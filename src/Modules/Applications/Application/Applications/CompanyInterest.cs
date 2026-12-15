using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Applications.Application.Applications;

// Records every company view, CV download and profile view for the candidate's tracking page.
// A direct UPDATE instead of the tracked entity: a view doesn't change the application, so it stays
// out of the audit log and ModifiedAtUtc, and two at once can't fail each other's concurrency check.
// It still changes xmin, so call it after the first-time stamp is saved. Days are UTC days.
internal static class CompanyInterest
{
    internal static Task RecordViewAsync(IApplicationsDbContext db, Guid applicationId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        return db.Applications
            .Where(a => a.Id == applicationId)
            .ExecuteUpdateAsync(set => set.SetProperty(a => a.LastCompanyActivityAtUtc, now), ct);
    }

    internal static Task RecordCvDownloadAsync(IApplicationsDbContext db, Guid applicationId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var today = now.Date;
        return db.Applications
            .Where(a => a.Id == applicationId)
            .ExecuteUpdateAsync(
                set => set
                    .SetProperty(
                        a => a.CvDownloadDayCount,
                        a => a.LastCvDownloadedAtUtc >= today ? a.CvDownloadDayCount : a.CvDownloadDayCount + 1)
                    .SetProperty(a => a.LastCvDownloadedAtUtc, now)
                    .SetProperty(a => a.LastCompanyActivityAtUtc, now),
                ct);
    }

    internal static Task RecordProfileViewAsync(IApplicationsDbContext db, Guid applicationId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var today = now.Date;
        return db.Applications
            .Where(a => a.Id == applicationId)
            .ExecuteUpdateAsync(
                set => set
                    .SetProperty(
                        a => a.ProfileViewDayCount,
                        a => a.LastProfileViewedAtUtc >= today ? a.ProfileViewDayCount : a.ProfileViewDayCount + 1)
                    .SetProperty(a => a.LastProfileViewedAtUtc, now)
                    .SetProperty(a => a.LastCompanyActivityAtUtc, now),
                ct);
    }
}
