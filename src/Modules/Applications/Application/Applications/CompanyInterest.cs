using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Applications.Application.Applications;

// Records every company view, CV download and profile view for the candidate's tracking page.
// A direct UPDATE instead of the tracked entity: a view doesn't change the application, so it stays
// out of the audit log and ModifiedAtUtc, and two at once can't fail each other's concurrency check.
// It still changes xmin, so call it after the first-time stamp is saved.
internal static class CompanyInterest
{
    // A reload or a double click right after counts as the same view.
    private static readonly TimeSpan RepeatWindow = TimeSpan.FromMinutes(1);

    internal static Task RecordViewAsync(IApplicationsDbContext db, Guid applicationId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        return db.Applications
            .Where(a => a.Id == applicationId)
            .ExecuteUpdateAsync(set => set.SetProperty(a => a.LastCompanyActivityAtUtc, now), ct);
    }

    internal static async Task RecordCvDownloadAsync(IApplicationsDbContext db, Guid applicationId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var repeatsAfter = now - RepeatWindow;
        await RecordViewAsync(db, applicationId, ct);
        await db.Applications
            .Where(a => a.Id == applicationId && !a.CvDownloadsAtUtc.Any(at => at > repeatsAfter))
            .ExecuteUpdateAsync(
                set => set.SetProperty(a => a.CvDownloadsAtUtc, a => PostgresArray.Append(a.CvDownloadsAtUtc, now)), ct);
    }

    internal static async Task RecordProfileViewAsync(IApplicationsDbContext db, Guid applicationId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var repeatsAfter = now - RepeatWindow;
        await RecordViewAsync(db, applicationId, ct);
        await db.Applications
            .Where(a => a.Id == applicationId && !a.ProfileViewsAtUtc.Any(at => at > repeatsAfter))
            .ExecuteUpdateAsync(
                set => set.SetProperty(a => a.ProfileViewsAtUtc, a => PostgresArray.Append(a.ProfileViewsAtUtc, now)), ct);
    }
}
