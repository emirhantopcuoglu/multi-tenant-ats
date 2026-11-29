using Ats.Shared.Infrastructure;

namespace Ats.UnitTests.Shared;

public class DocxHiddenTextTests
{
    private const string Visible = "Visible";
    private const string Hidden = "Kubernetes";
    private const string VisibleParagraph = $"<w:p><w:r><w:t>{Visible}</w:t></w:r></w:p>";

    [Fact]
    public void text_marked_hidden_should_be_left_out()
    {
        var text = Extract(VisibleParagraph + Paragraph("<w:vanish/>"));

        AssertOnlyVisibleText(text);
    }

    // Word writes this to switch off hidden text that a style turned on.
    [Fact]
    public void text_with_hidden_switched_off_should_be_kept()
    {
        var text = Extract(Paragraph("""<w:vanish w:val="0"/>"""));

        Assert.Contains(Hidden, text);
    }

    // Word's smallest size, 1 pt.
    [Fact]
    public void text_smaller_than_two_points_should_be_left_out()
    {
        var text = Extract(VisibleParagraph + Paragraph("""<w:sz w:val="2"/>"""));

        AssertOnlyVisibleText(text);
    }

    [Fact]
    public void white_text_should_be_left_out()
    {
        var text = Extract(VisibleParagraph + Paragraph("""<w:color w:val="FFFFFF"/>"""));

        AssertOnlyVisibleText(text);
    }

    [Fact]
    public void white_text_in_a_white_cell_should_be_left_out()
    {
        var text = Extract(VisibleParagraph + Cell("FFFFFF", Paragraph("""<w:color w:val="FFFFFF"/>""")));

        AssertOnlyVisibleText(text);
    }

    // The dark sidebar of many CV templates.
    [Fact]
    public void white_text_in_a_dark_cell_should_be_kept()
    {
        var text = Extract(Cell("1E293B", Paragraph("""<w:color w:val="FFFFFF"/>""")));

        Assert.Contains(Hidden, text);
    }

    [Fact]
    public void white_text_on_a_highlight_should_be_kept()
    {
        var text = Extract(Paragraph("""<w:color w:val="FFFFFF"/><w:highlight w:val="black"/>"""));

        Assert.Contains(Hidden, text);
    }

    [Fact]
    public void text_in_the_colour_of_its_cell_should_be_left_out()
    {
        var text = Extract(VisibleParagraph + Cell("1E5AC8", Paragraph("""<w:color w:val="1E5AC8"/>""")));

        AssertOnlyVisibleText(text);
    }

    [Fact]
    public void text_in_the_colour_of_its_highlight_should_be_left_out()
    {
        var text = Extract(VisibleParagraph + Paragraph("""<w:color w:val="00FF00"/><w:highlight w:val="green"/>"""));

        AssertOnlyVisibleText(text);
    }

    // The run's own shading is drawn over the cell's, so that is what the text sits on.
    [Fact]
    public void text_on_its_own_shading_should_be_kept_even_in_a_cell_of_its_colour()
    {
        var text = Extract(Cell("1E5AC8", Paragraph(
            """<w:color w:val="1E5AC8"/><w:shd w:val="clear" w:color="auto" w:fill="FFFFFF"/>""")));

        Assert.Contains(Hidden, text);
    }

    // Word picks black or white against the background for this colour.
    [Fact]
    public void automatic_text_colour_should_be_kept_in_any_cell()
    {
        var text = Extract(Cell("000000", Paragraph("""<w:color w:val="auto"/>""")));

        Assert.Contains(Hidden, text);
    }

    // Word places a floating shape itself, so there is no telling which text it sits behind.
    [Fact]
    public void white_text_in_a_document_with_a_floating_shape_should_be_kept()
    {
        const string floatingShape =
            """<w:p><w:r><w:drawing><wp:anchor xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" behindDoc="1"/></w:drawing></w:r></w:p>""";

        var text = Extract(floatingShape + Paragraph("""<w:color w:val="FFFFFF"/>"""));

        Assert.Contains(Hidden, text);
    }

    [Fact]
    public void text_hidden_by_its_character_style_should_be_left_out()
    {
        var text = ExtractWithStyles(
            VisibleParagraph + """<w:p><w:r><w:rPr><w:rStyle w:val="Note"/></w:rPr><w:t>Kubernetes</w:t></w:r></w:p>""",
            CharacterStyle("Note", "<w:vanish/>"));

        AssertOnlyVisibleText(text);
    }

    [Fact]
    public void text_made_white_by_its_paragraph_style_should_be_left_out()
    {
        var text = ExtractWithStyles(
            VisibleParagraph + StyledParagraph("Quiet"),
            ParagraphStyle("Quiet", runProperties: """<w:color w:val="FFFFFF"/>"""));

        AssertOnlyVisibleText(text);
    }

    [Fact]
    public void text_in_a_style_based_on_a_hidden_one_should_be_left_out()
    {
        var text = ExtractWithStyles(
            VisibleParagraph + StyledParagraph("Child"),
            ParagraphStyle("Parent", runProperties: "<w:vanish/>") + ParagraphStyle("Child", basedOn: "Parent"));

        AssertOnlyVisibleText(text);
    }

    // A paragraph with no style of its own takes the default one.
    [Fact]
    public void text_made_white_by_the_default_paragraph_style_should_be_left_out()
    {
        var text = ExtractWithStyles(
            $"<w:p><w:pPr><w:pStyle w:val=\"Plain\"/></w:pPr><w:r><w:t>{Visible}</w:t></w:r></w:p>" +
            $"<w:p><w:r><w:t>{Hidden}</w:t></w:r></w:p>",
            ParagraphStyle("Plain") +
            """<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:rPr><w:color w:val="FFFFFF"/></w:rPr></w:style>""");

        AssertOnlyVisibleText(text);
    }

    [Fact]
    public void text_made_white_by_the_document_defaults_should_be_left_out()
    {
        var text = ExtractWithStyles(
            $"<w:p><w:r><w:rPr><w:color w:val=\"000000\"/></w:rPr><w:t>{Visible}</w:t></w:r></w:p>" +
            $"<w:p><w:r><w:t>{Hidden}</w:t></w:r></w:p>",
            """<w:docDefaults><w:rPrDefault><w:rPr><w:color w:val="FFFFFF"/></w:rPr></w:rPrDefault></w:docDefaults>""");

        AssertOnlyVisibleText(text);
    }

    // Formatting on the run beats its style, as it does in Word.
    [Fact]
    public void text_shown_on_the_run_should_be_kept_even_if_its_style_hides_it()
    {
        var text = ExtractWithStyles(
            """<w:p><w:r><w:rPr><w:rStyle w:val="Note"/><w:vanish w:val="0"/></w:rPr><w:t>Kubernetes</w:t></w:r></w:p>""",
            CharacterStyle("Note", "<w:vanish/>"));

        Assert.Contains(Hidden, text);
    }

    // The dark sidebar again, this time set up as a paragraph style.
    [Fact]
    public void white_text_in_a_style_with_dark_shading_should_be_kept()
    {
        var text = ExtractWithStyles(
            StyledParagraph("Sidebar"),
            ParagraphStyle(
                "Sidebar",
                runProperties: """<w:color w:val="FFFFFF"/>""",
                paragraphProperties: """<w:shd w:val="clear" w:color="auto" w:fill="1E293B"/>"""));

        Assert.Contains(Hidden, text);
    }

    [Fact]
    public void styles_based_on_each_other_in_a_loop_should_not_hang_the_extraction()
    {
        var text = ExtractWithStyles(
            StyledParagraph("A"),
            ParagraphStyle("A", basedOn: "B") + ParagraphStyle("B", basedOn: "A"));

        Assert.Contains(Hidden, text);
    }

    private static string StyledParagraph(string styleId) =>
        $"""<w:p><w:pPr><w:pStyle w:val="{styleId}"/></w:pPr><w:r><w:t>{Hidden}</w:t></w:r></w:p>""";

    private static string CharacterStyle(string styleId, string runProperties) =>
        $"""<w:style w:type="character" w:styleId="{styleId}"><w:rPr>{runProperties}</w:rPr></w:style>""";

    private static string ParagraphStyle(
        string styleId, string runProperties = "", string paragraphProperties = "", string? basedOn = null) =>
        $"""<w:style w:type="paragraph" w:styleId="{styleId}">""" +
        (basedOn is null ? "" : $"""<w:basedOn w:val="{basedOn}"/>""") +
        $"<w:pPr>{paragraphProperties}</w:pPr><w:rPr>{runProperties}</w:rPr></w:style>";

    private static string ExtractWithStyles(string body, string styles) =>
        new DocxTextExtractor().Extract(TestDocx.WithBodyAndStyles(body, styles));

    private static string Paragraph(string runProperties) =>
        $"<w:p><w:r><w:rPr>{runProperties}</w:rPr><w:t>{Hidden}</w:t></w:r></w:p>";

    private static string Cell(string fill, string content) =>
        $"""<w:tbl><w:tr><w:tc><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="{fill}"/></w:tcPr>{content}</w:tc></w:tr></w:tbl>""";

    private static string Extract(string body) => new DocxTextExtractor().Extract(TestDocx.WithBody(body));

    private static void AssertOnlyVisibleText(string text)
    {
        Assert.Contains(Visible, text);
        Assert.DoesNotContain(Hidden, text);
    }
}
