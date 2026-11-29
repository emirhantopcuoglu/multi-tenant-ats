using System.Xml.Linq;

namespace Ats.Shared.Infrastructure;

public sealed partial class DocxTextExtractor
{
    // Where a run's formatting comes from when it isn't set on the run itself: its character style, its
    // paragraph's style (or the default paragraph style), each with the styles they are based on, then
    // the document defaults. Table styles are not read: what they apply depends on the cell's place in
    // the table.
    private sealed class DocxStyles
    {
        // A based-on chain longer than this is a loop in a broken file.
        private const int MaxBasedOnDepth = 20;

        public static readonly DocxStyles None = new(new Dictionary<string, XElement>(), null, null);

        private readonly Dictionary<string, XElement> _stylesById;
        private readonly string? _defaultParagraphStyleId;
        private readonly XElement? _defaultRunProperties;

        private DocxStyles(
            Dictionary<string, XElement> stylesById, string? defaultParagraphStyleId, XElement? defaultRunProperties)
        {
            _stylesById = stylesById;
            _defaultParagraphStyleId = defaultParagraphStyleId;
            _defaultRunProperties = defaultRunProperties;
        }

        public static DocxStyles From(XDocument styles)
        {
            var stylesById = new Dictionary<string, XElement>();
            foreach (var style in styles.Descendants(W + "style"))
            {
                if ((string?)style.Attribute(W + "styleId") is { } id)
                    stylesById.TryAdd(id, style);
            }

            var defaultParagraphStyle = styles.Descendants(W + "style").FirstOrDefault(style =>
                (string?)style.Attribute(W + "type") == "paragraph"
                && (string?)style.Attribute(W + "default") is "1" or "true" or "on");
            var defaultRunProperties = styles.Descendants(W + "rPrDefault").Elements(W + "rPr").FirstOrDefault();

            return new DocxStyles(
                stylesById, (string?)defaultParagraphStyle?.Attribute(W + "styleId"), defaultRunProperties);
        }

        // Most specific first, so the first value found for a property is the one Word uses.
        public IEnumerable<XElement> RunPropertiesOf(XElement run)
        {
            var direct = run.Element(W + "rPr");
            if (direct is not null)
                yield return direct;

            foreach (var style in BasedOnChain(ValueOf(direct?.Element(W + "rStyle"))))
            {
                if (style.Element(W + "rPr") is { } properties)
                    yield return properties;
            }

            if (run.Ancestors(W + "p").FirstOrDefault() is { } paragraph)
            {
                foreach (var style in BasedOnChain(ParagraphStyleIdOf(paragraph)))
                {
                    if (style.Element(W + "rPr") is { } properties)
                        yield return properties;
                }
            }

            if (_defaultRunProperties is not null)
                yield return _defaultRunProperties;
        }

        public IEnumerable<XElement> ParagraphPropertiesOf(XElement paragraph)
        {
            if (paragraph.Element(W + "pPr") is { } direct)
                yield return direct;

            foreach (var style in BasedOnChain(ParagraphStyleIdOf(paragraph)))
            {
                if (style.Element(W + "pPr") is { } properties)
                    yield return properties;
            }
        }

        private string? ParagraphStyleIdOf(XElement paragraph) =>
            ValueOf(paragraph.Element(W + "pPr")?.Element(W + "pStyle")) ?? _defaultParagraphStyleId;

        private IEnumerable<XElement> BasedOnChain(string? styleId)
        {
            for (var depth = 0; styleId is not null && depth < MaxBasedOnDepth; depth++)
            {
                if (!_stylesById.TryGetValue(styleId, out var style))
                    yield break;

                yield return style;
                styleId = ValueOf(style.Element(W + "basedOn"));
            }
        }
    }
}
