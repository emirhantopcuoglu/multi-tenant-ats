using Ats.Modules.Interviews.Domain;
using Ats.Shared.Contracts.Interviews;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Interviews.Application;

// Read port for other modules; never exposes the Interview aggregate.
public sealed class InterviewDirectory : IInterviewDirectory
{
    private readonly IInterviewsDbContext _db;

    public InterviewDirectory(IInterviewsDbContext db) => _db = db;

    public async Task<int> CountUpcomingInterviewsAsync(
        DateTime nowUtc, CancellationToken cancellationToken = default)
    {
        // Upcoming means still Scheduled and in the future.
        return await _db.Interviews
            .AsNoTracking()
            .CountAsync(
                i => i.Status == InterviewStatus.Scheduled && i.ScheduledAtUtc >= nowUtc,
                cancellationToken);
    }

    public async Task<IReadOnlyList<CandidateInterviewInfo>> GetForApplicationAsync(
        Guid tenantId, Guid applicationId, CancellationToken cancellationToken = default)
    {
        // Explicit tenant: the caller runs across tenants and has already checked this application
        // belongs to tenantId.
        var interviews = await _db.Interviews
            .AsNoTracking()
            .IgnoreQueryFilters()
            .Where(i => i.TenantId == tenantId && i.ApplicationId == applicationId && !i.IsDeleted)
            .OrderBy(i => i.ScheduledAtUtc)
            .ToListAsync(cancellationToken);
        return interviews.Select(ToCandidateInfo).ToList();
    }

    public async Task<IReadOnlyList<CandidateInterviewInfo>> GetForApplicationsAsync(
        IReadOnlyCollection<Guid> applicationIds, CancellationToken cancellationToken = default)
    {
        if (applicationIds.Count == 0)
            return [];

        // No tenant filter: the caller already resolved these ids to one candidate's applications.
        var interviews = await _db.Interviews
            .AsNoTracking()
            .IgnoreQueryFilters()
            .Where(i => applicationIds.Contains(i.ApplicationId) && !i.IsDeleted)
            .OrderBy(i => i.ScheduledAtUtc)
            .ToListAsync(cancellationToken);
        return interviews.Select(ToCandidateInfo).ToList();
    }

    // Mapped in memory: the room times are computed properties EF can't translate.
    private static CandidateInterviewInfo ToCandidateInfo(Interview interview) =>
        new(interview.Id, interview.ApplicationId, interview.Type.ToString(), interview.ScheduledAtUtc,
            interview.DurationMinutes, interview.Status.ToString(),
            interview.RoomToken is { } token
                ? new CandidateInterviewRoomWindow(token, interview.RoomOpensAtUtc, interview.RoomClosesAtUtc)
                : null);
}
