using System.Net;
using Ats.Shared.Kernel;

namespace Ats.Shared.Infrastructure;

// The one layout every email uses. Tables and inline styles, because mail clients drop most CSS.
public static class EmailTemplate
{
    private const string Dark = "#1d1029";
    private const string Muted = "#665b71";
    private const string Line = "#ddd6e4";
    private const string Fonts = "'Red Hat Text',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
    private const string TextStyle = $"font-family:{Fonts};font-size:16px;line-height:24px;color:{Dark}";
    private const string MutedStyle = $"font-family:{Fonts};font-size:14px;line-height:21px;color:{Muted}";

    public static string Render(EmailMessage message, IEmailTextProvider texts)
    {
        var heading = WebUtility.HtmlEncode(message.Subject);
        var button = message.Button is null ? string.Empty : RenderButton(message.Button);
        var plainLink = message.Button is { ShowsUrl: true }
            ? RenderPlainLink(message.Button.Url, texts.Get(EmailTextKeys.Layout.PlainLink, message.Language))
            : string.Empty;
        var note = message.HtmlNote is null ? string.Empty : $"""<div style="{MutedStyle}">{message.HtmlNote}</div>""";

        return $"""
            <!DOCTYPE html>
            <html lang="{message.Language}">
            <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <meta name="color-scheme" content="light">
            <title>{heading}</title>
            </head>
            <body style="margin:0;padding:0;background-color:#f3eff7">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3eff7">
            <tr><td align="center" style="padding:24px 12px">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;border-radius:10px;overflow:hidden">
            <tr><td bgcolor="{Dark}" style="padding:20px 28px;font-family:{Fonts};font-size:24px;line-height:28px;font-weight:500;color:#ffffff">at<span style="font-weight:800">Step</span></td></tr>
            <tr><td style="padding:26px 28px 14px;overflow-wrap:anywhere">
            <h1 style="margin:0 0 14px;font-family:{Fonts};font-size:26px;line-height:32px;font-weight:800;color:{Dark}">{heading}</h1>
            <div style="{TextStyle}">{message.HtmlBody}</div>
            {button}
            {plainLink}
            {note}
            </td></tr>
            <tr><td style="padding:14px 28px 18px;border-top:1px solid {Line};{MutedStyle}">{texts.Get(EmailTextKeys.Layout.Footer, message.Language)}</td></tr>
            </table>
            </td></tr>
            </table>
            </body>
            </html>
            """;
    }

    // The color sits on the cell, so the button keeps its shape in clients that ignore padding on links.
    private static string RenderButton(EmailButton button) =>
        $"""
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 18px">
        <tr><td bgcolor="{Dark}" style="border-radius:6px">
        <a href="{WebUtility.HtmlEncode(button.Url)}" style="display:inline-block;padding:11px 20px;font-family:{Fonts};font-size:16px;line-height:22px;font-weight:700;color:#ffffff;text-decoration:none">{WebUtility.HtmlEncode(button.Label)}</a>
        </td></tr>
        </table>
        """;

    private static string RenderPlainLink(string url, string intro)
    {
        var address = WebUtility.HtmlEncode(url);
        return $"""<p style="margin:0 0 14px;{MutedStyle}">{intro} <a href="{address}" style="color:{Muted}">{address}</a></p>""";
    }
}
