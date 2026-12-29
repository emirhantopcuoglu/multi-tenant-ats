using System.Net;
using Ats.Shared.Kernel;

namespace Ats.Modules.Notifications.Infrastructure;

// Shared by the emails about an application.
internal static class ApplicationEmailFormatting
{
    // The title is missing only when the job is gone.
    public static string RolePhrase(string? jobTitle, IEmailTextProvider emailText, string language) =>
        string.IsNullOrWhiteSpace(jobTitle)
            ? emailText.Get(EmailTextKeys.Application.FallbackRole, language)
            : emailText.Get(EmailTextKeys.Application.Role, language, WebUtility.HtmlEncode(jobTitle));

    // A name without a translation is sent as is: a missing key would throw and lose the email.
    public static string StageName(string stageName, IEmailTextProvider emailText, string language) =>
        EmailTextKeys.Application.Stages.Contains(stageName)
            ? emailText.Get(EmailTextKeys.Application.StagePrefix + stageName, language)
            : WebUtility.HtmlEncode(stageName);

    public static EmailButton ApplicationButton(
        CandidateEmailOptions options, Guid applicationId, IEmailTextProvider emailText, string language) =>
        new(emailText.Get(EmailTextKeys.Application.Button, language), $"{options.ApplicationsUrl}/{applicationId}");
}
