using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml;
using System.Xml.Linq;
using Ats.Shared.Kernel;

namespace Ats.Shared.Infrastructure;

// A DOCX is a ZIP with the text in word/document.xml and the styles in word/styles.xml, so the BCL is
// enough; only plain text is needed.
public sealed partial class DocxTextExtractor : IDocxTextExtractor
{
    private const string DocumentPartPath = "word/document.xml";
    private const string StylesPartPath = "word/styles.xml";

    // A CV's document.xml is tens of kilobytes; this is already a long book. The styles part gets the same cap.
    public const long MaxDocumentPartBytes = 5 * 1024 * 1024;

    // 2 pt; w:sz is in half-points, and Word's smallest size is 1 pt.
    private const int MinReadableHalfPoints = 4;
    // #F2F2F2 and lighter, as for PDFs.
    private const int NearWhiteChannel = 0xF2;
    // Colours this close look the same to a reader, as for PDFs (5%).
    private const int IndistinguishableChannelDifference = 0x0D;

    // Word's highlight colours, which it stores by name.
    private static readonly Dictionary<string, int> HighlightColors = new()
    {
        ["black"] = 0x000000,
        ["blue"] = 0x0000FF,
        ["cyan"] = 0x00FFFF,
        ["green"] = 0x00FF00,
        ["magenta"] = 0xFF00FF,
        ["red"] = 0xFF0000,
        ["yellow"] = 0xFFFF00,
        ["white"] = 0xFFFFFF,
        ["darkBlue"] = 0x000080,
        ["darkCyan"] = 0x008080,
        ["darkGreen"] = 0x008000,
        ["darkMagenta"] = 0x800080,
        ["darkRed"] = 0x800000,
        ["darkYellow"] = 0x808000,
        ["darkGray"] = 0x808080,
        ["lightGray"] = 0xC0C0C0
    };

    private static readonly XNamespace W =
        "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    private static readonly XNamespace Wp =
        "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
    private static readonly XName[] TablePropertyElements = [W + "tcPr", W + "tblPr"];

    public string Extract(byte[] docxBytes)
    {
        try
        {
            using var stream = new MemoryStream(docxBytes);
            using var archive = new ZipArchive(stream, ZipArchiveMode.Read);

            // A ZIP that isn't a Word document yields no text instead of an exception.
            var documentPart = archive.GetEntry(DocumentPartPath);
            if (documentPart is null)
                return string.Empty;

            var document = LoadPart(documentPart);
            var styles = archive.GetEntry(StylesPartPath) is { } stylesPart
                ? DocxStyles.From(LoadPart(stylesPart))
                : DocxStyles.None;

            return ExtractParagraphText(document, styles);
        }
        // A broken archive can't be fixed by a retry, so report it as TextExtractionException.
        catch (InvalidDataException exception)
        {
            throw new TextExtractionException("The DOCX archive is corrupted.", exception);
        }
        catch (XmlException exception)
        {
            throw new TextExtractionException("A DOCX part is not valid XML.", exception);
        }
    }

    // Length comes from the archive header. The BCL never inflates past it, so this bounds memory even
    // when the header lies, and a bomb is refused before anything is inflated.
    private static XDocument LoadPart(ZipArchiveEntry part)
    {
        if (part.Length > MaxDocumentPartBytes)
            throw new TextExtractionException(
                $"The DOCX part {part.FullName} opens to {part.Length} bytes, over the {MaxDocumentPartBytes} limit.");

        using var partStream = part.Open();
        using var reader = XmlReader.Create(partStream, new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit });
        return XDocument.Load(reader);
    }

    private static string ExtractParagraphText(XDocument document, DocxStyles styles)
    {
        var builder = new StringBuilder();
        var hasFloatingContent = HasFloatingContent(document);

        // One line per paragraph. Table cells contain paragraphs, so tables need no special handling.
        foreach (var paragraph in document.Descendants(W + "p"))
        {
            foreach (var node in paragraph.Descendants())
            {
                if (node.Parent!.Name == W + "r" && IsHidden(node.Parent, hasFloatingContent, styles))
                    continue;

                if (node.Name == W + "t")
                    builder.Append(node.Value);
                else if (node.Name == W + "tab")
                    builder.Append(' ');
                else if (node.Name == W + "br" || node.Name == W + "cr")
                    builder.AppendLine();
            }

            builder.AppendLine();
        }

        return builder.ToString();
    }

    // Text a reader can't see is left out, as for PDFs. Each property is the one Word applies: set on the
    // run, or else inherited from a style.
    private static bool IsHidden(XElement run, bool hasFloatingContent, DocxStyles styles)
    {
        var runProperties = styles.RunPropertiesOf(run).ToList();
        XElement? Applied(string name) =>
            runProperties.Select(properties => properties.Element(W + name)).FirstOrDefault(found => found is not null);

        var color = ValueOf(Applied("color"));
        return IsSwitchedOn(Applied("vanish"))
            || HalfPoints(Applied("sz")) < MinReadableHalfPoints
            || (IsNearWhite(color) && !hasFloatingContent && !IsShaded(run, styles))
            || MatchesItsBackground(run, color, styles);
    }

    // Text in the colour of the shading or highlight right behind it, such as blue text in a blue cell.
    private static bool MatchesItsBackground(XElement run, string? runColor, DocxStyles styles) =>
        Rgb(runColor) is { } color
        && NearestBackground(run, styles) is { } background
        && Math.Abs((color >> 16) - (background >> 16)) <= IndistinguishableChannelDifference
        && Math.Abs(((color >> 8) & 0xFF) - ((background >> 8) & 0xFF)) <= IndistinguishableChannelDifference
        && Math.Abs((color & 0xFF) - (background & 0xFF)) <= IndistinguishableChannelDifference;

    // The first highlight or shading going out from the run. A patterned shading mixes two colours, so the
    // search stops there without an answer.
    private static int? NearestBackground(XElement run, DocxStyles styles)
    {
        foreach (var properties in PropertiesOutwardFrom(run, styles))
        {
            var highlight = ValueOf(properties.Element(W + "highlight"));
            if (highlight is not null && HighlightColors.TryGetValue(highlight, out var highlightColor))
                return highlightColor;

            if (properties.Element(W + "shd") is not { } shading)
                continue;

            var pattern = ValueOf(shading);
            if (pattern is not (null or "clear"))
                return pattern == "solid" ? Rgb((string?)shading.Attribute(W + "color")) : null;

            if (Rgb((string?)shading.Attribute(W + "fill")) is { } fill)
                return fill;
        }

        return null;
    }

    // Word places floating shapes, text boxes and the page colour itself, so any text could sit on one.
    private static bool HasFloatingContent(XDocument document) =>
        document.Descendants(Wp + "anchor").Any()
        || document.Descendants(W + "pict").Any()
        || document.Descendants(W + "background").Any();

    // Shading or a highlight on the run, or shading on the paragraph, cell or table around it.
    private static bool IsShaded(XElement run, DocxStyles styles) =>
        PropertiesOutwardFrom(run, styles)
            .Any(properties => IsBackground(properties.Element(W + "shd"))
                || ValueOf(properties.Element(W + "highlight")) is not (null or "none" or "white"));

    // The run's properties and styles, then the paragraph's, then the cell's and the table's.
    private static IEnumerable<XElement> PropertiesOutwardFrom(XElement run, DocxStyles styles)
    {
        foreach (var properties in styles.RunPropertiesOf(run))
            yield return properties;

        if (run.Ancestors(W + "p").FirstOrDefault() is not { } paragraph)
            yield break;

        foreach (var properties in styles.ParagraphPropertiesOf(paragraph))
            yield return properties;

        foreach (var ancestor in paragraph.Ancestors())
        {
            foreach (var properties in TablePropertyElements.Select(ancestor.Element).OfType<XElement>())
                yield return properties;
        }
    }

    // Word's shading button writes a fill colour; a pattern counts as well.
    private static bool IsBackground(XElement? shading) =>
        shading is not null
        && (ValueOf(shading) is not (null or "clear" or "nil")
            || ((string?)shading.Attribute(W + "fill") is { } fill && fill != "auto" && !IsNearWhite(fill)));

    private static bool IsSwitchedOn(XElement? toggle) =>
        toggle is not null && ValueOf(toggle) is (null or "1" or "true" or "on");

    private static int HalfPoints(XElement? size) =>
        int.TryParse(ValueOf(size), NumberStyles.None, CultureInfo.InvariantCulture, out var halfPoints)
            ? halfPoints
            : int.MaxValue;

    private static bool IsNearWhite(string? hex) =>
        Rgb(hex) is { } rgb
        && (rgb >> 16) >= NearWhiteChannel
        && ((rgb >> 8) & 0xFF) >= NearWhiteChannel
        && (rgb & 0xFF) >= NearWhiteChannel;

    // Null for "auto", which Word turns black or white against the background.
    private static int? Rgb(string? hex) =>
        hex is { Length: 6 } && int.TryParse(hex, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var rgb)
            ? rgb
            : null;

    private static string? ValueOf(XElement? element) => (string?)element?.Attribute(W + "val");
}
