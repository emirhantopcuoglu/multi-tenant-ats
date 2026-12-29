using Ats.Shared.Infrastructure;
using Ats.Shared.Kernel;

namespace Ats.UnitTests.Shared;

public class EmailTemplateTests
{
    private const string Url = "https://ats.example/reset?userId=1&token=a";
    private static readonly JsonEmailTextProvider Texts = new();

    private static EmailMessage Message(EmailButton? button = null) =>
        new("Reset <your> password", "<p>Hello</p>", SupportedLanguages.English) { Button = button };

    [Fact]
    public void Should_use_the_subject_as_an_encoded_heading_and_keep_the_body_markup()
    {
        var html = EmailTemplate.Render(Message(), Texts);

        Assert.Contains(">Reset &lt;your&gt; password</h1>", html);
        Assert.Contains("<p>Hello</p>", html);
        Assert.Contains("lang=\"en\"", html);
    }

    [Fact]
    public void Should_encode_the_button_link()
    {
        var html = EmailTemplate.Render(Message(new EmailButton("Choose <one>", Url)), Texts);

        Assert.Contains("href=\"https://ats.example/reset?userId=1&amp;token=a\"", html);
        Assert.Contains(">Choose &lt;one&gt;</a>", html);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void Should_print_the_address_only_when_asked(bool showsUrl)
    {
        var html = EmailTemplate.Render(Message(new EmailButton("Reset", Url, showsUrl)), Texts);

        Assert.Equal(showsUrl, html.Contains(Texts.Get(EmailTextKeys.Layout.PlainLink, SupportedLanguages.English)));
        Assert.Equal(showsUrl, html.Contains(">https://ats.example/reset?userId=1&amp;token=a</a>"));
    }

    [Fact]
    public void Should_leave_out_the_link_when_there_is_no_button()
    {
        Assert.DoesNotContain("<a ", EmailTemplate.Render(Message(), Texts));
    }
}
