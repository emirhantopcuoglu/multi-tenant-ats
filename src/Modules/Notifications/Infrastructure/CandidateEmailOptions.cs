namespace Ats.Modules.Notifications.Infrastructure;

// The pages that emails to candidates link to.
public sealed class CandidateEmailOptions
{
    public const string SectionName = "CandidateEmail";

    // Emails link here, not to the room: they get forwarded and kept, and the page shows the join
    // button once the room opens.
    public string InterviewsUrl { get; init; } = string.Empty;

    // One application is at {ApplicationsUrl}/{id}.
    public string ApplicationsUrl { get; init; } = string.Empty;

    // The open jobs of every company.
    public string JobsUrl { get; init; } = string.Empty;
}
