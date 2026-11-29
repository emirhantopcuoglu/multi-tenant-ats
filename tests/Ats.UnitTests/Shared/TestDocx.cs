using System.IO.Compression;
using System.Text;

namespace Ats.UnitTests.Shared;

internal static class TestDocx
{
    public const string WordprocessingNamespace =
        "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

    public static byte[] WithBody(string bodyXml) => WithDocumentPart(Document(bodyXml));

    // Styles are the <w:style> and <w:docDefaults> elements that go inside <w:styles>.
    public static byte[] WithBodyAndStyles(string bodyXml, string stylesXml)
    {
        return WithParts(
            Document(bodyXml),
            $"""
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <w:styles xmlns:w="{WordprocessingNamespace}">{stylesXml}</w:styles>
            """);
    }

    public static byte[] WithDocumentPart(string documentXml) => WithParts(documentXml, stylesXml: null);

    private static string Document(string bodyXml) => $"""
        <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
        <w:document xmlns:w="{WordprocessingNamespace}">
          <w:body>{bodyXml}</w:body>
        </w:document>
        """;

    private static byte[] WithParts(string documentXml, string? stylesXml)
    {
        using var stream = new MemoryStream();
        using (var archive = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
        {
            Write(archive, "word/document.xml", documentXml);
            if (stylesXml is not null)
                Write(archive, "word/styles.xml", stylesXml);
        }

        return stream.ToArray();
    }

    private static void Write(ZipArchive archive, string path, string content)
    {
        using var writer = new StreamWriter(archive.CreateEntry(path).Open(), Encoding.UTF8);
        writer.Write(content);
    }
}
