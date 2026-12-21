namespace Ats.Modules.Notifications.Infrastructure;

public sealed class InterviewEmailOptions
{
    public const string SectionName = "InterviewEmail";

    // The candidate's "My interviews" page. Emails link here, not to the room: they get forwarded and
    // kept, and the page shows the join button once the room opens.
    public string CandidateInterviewsUrl { get; init; } = string.Empty;
}
