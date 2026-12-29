namespace Ats.Shared.Kernel;

// What an email says; the sender puts it in the shared layout under the subject as a heading.
// HtmlBody and HtmlNote are markup, so callers encode what people typed. The rest is plain text.
public sealed record EmailMessage(string Subject, string HtmlBody, string Language)
{
    public EmailButton? Button { get; init; }

    // Under the button, for example how long the link works.
    public string? HtmlNote { get; init; }
}

// ShowsUrl also prints the address, for one-time links that have to work even where buttons don't.
public sealed record EmailButton(string Label, string Url, bool ShowsUrl = false);
