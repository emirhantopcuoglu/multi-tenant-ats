namespace Ats.Shared.Infrastructure;

// Hangfire uses the main Postgres connection and keeps its own "hangfire" schema.
public sealed class HangfireOptions
{
    public const string SectionName = "Hangfire";

    public string ExpiredInvitationCleanupCron { get; init; } = "0 0 * * *";

    // The interval is the worst-case delay. Every five minutes keeps the starting-soon reminder
    // (due ten minutes before) from arriving after the interview starts.
    public string InterviewReminderCron { get; init; } = "*/5 * * * *";

    // An expired job stays open until this runs, so hourly keeps that to under an hour.
    public string JobExpiryCron { get; init; } = "5 * * * *";

    public string OrphanFileCleanupCron { get; init; } = "0 3 * * *";

    public string CandidateAccountDeletionCron { get; init; } = "0 2 * * *";

    public string ClosedApplicationRetentionCron { get; init; } = "30 2 * * *";

    public string RetentionCleanupCron { get; init; } = "0 4 * * *";
}
