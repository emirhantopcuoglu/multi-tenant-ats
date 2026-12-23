using Ats.Modules.Applications.Application.Applications;
using Ats.Modules.Applications.Domain;
using Ats.Shared.Contracts.Applications;
using Ats.Shared.Contracts.Jobs;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Applications.Application;

// Read port for other modules. Returns flat read models, never the Application aggregate.
public sealed class ApplicationDirectory : IApplicationDirectory
{
    private readonly IApplicationsDbContext _db;
    private readonly IJobDirectory _jobs;

    public ApplicationDirectory(IApplicationsDbContext db, IJobDirectory jobs)
    {
        _db = db;
        _jobs = jobs;
    }

    public Task<ApplicationForScheduling?> GetForSchedulingAsync(
        Guid applicationId, CancellationToken cancellationToken = default) =>
        GetForSchedulingAsync(
            _db.Applications.AsNoTracking(), _db.Candidates.AsNoTracking(), applicationId, cancellationToken);

    public Task<ApplicationForScheduling?> GetForSchedulingAsync(
        Guid tenantId, Guid applicationId, CancellationToken cancellationToken = default) =>
        GetForSchedulingAsync(
            _db.Applications.AsNoTracking().IgnoreQueryFilters().Where(a => a.TenantId == tenantId),
            _db.Candidates.AsNoTracking().IgnoreQueryFilters().Where(c => c.TenantId == tenantId),
            applicationId, cancellationToken);

    // For cross-tenant callers both queries bypass the filter and match the tenant explicitly,
    // Candidate included, or the join finds nothing. The title lookup isn't tied to the current
    // tenant either: a candidate opening an interview room has none.
    private async Task<ApplicationForScheduling?> GetForSchedulingAsync(
        IQueryable<Domain.Application> applications, IQueryable<Candidate> candidates,
        Guid applicationId, CancellationToken cancellationToken)
    {
        var row = await (
            from a in applications
            where a.Id == applicationId
            join c in candidates on a.CandidateId equals c.Id
            select new
            {
                a.Id,
                IsActive = a.Status == ApplicationStatus.Active,
                a.JobId,
                a.CandidateAccountId,
                CandidateId = c.Id,
                c.Email,
                c.FirstName
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (row is null)
            return null;

        var jobs = await _jobs.GetSummariesAsync([row.JobId], cancellationToken);
        return new ApplicationForScheduling(
            row.Id, row.IsActive, row.JobId, TitleOf(row.JobId, jobs),
            row.CandidateId, row.CandidateAccountId, row.Email, row.FirstName);
    }

    // Two queries for any batch size, instead of two per application.
    public async Task<IReadOnlyDictionary<Guid, ApplicationForScheduling>> GetForSchedulingAsync(
        IReadOnlyCollection<Guid> applicationIds, CancellationToken cancellationToken = default)
    {
        if (applicationIds.Count == 0)
            return new Dictionary<Guid, ApplicationForScheduling>();

        var rows = await (
            from a in _db.Applications.AsNoTracking().IgnoreQueryFilters()
            where applicationIds.Contains(a.Id)
            join c in _db.Candidates.AsNoTracking().IgnoreQueryFilters() on a.CandidateId equals c.Id
            select new
            {
                a.Id,
                IsActive = a.Status == ApplicationStatus.Active,
                a.JobId,
                a.CandidateAccountId,
                CandidateId = c.Id,
                c.Email,
                c.FirstName
            })
            .ToListAsync(cancellationToken);

        var jobs = await _jobs.GetSummariesAsync(
            rows.Select(row => row.JobId).Distinct().ToList(), cancellationToken);

        return rows.ToDictionary(
            row => row.Id,
            row => new ApplicationForScheduling(
                row.Id, row.IsActive, row.JobId, TitleOf(row.JobId, jobs),
                row.CandidateId, row.CandidateAccountId, row.Email, row.FirstName));
    }

    // A missing title becomes an empty string; consumers fall back to a generic phrase.
    private static string TitleOf(Guid jobId, IReadOnlyDictionary<Guid, JobSummary> jobs) =>
        jobs.TryGetValue(jobId, out var job) ? job.Title : string.Empty;

    public async Task<IReadOnlyDictionary<Guid, string>> GetCandidateNamesByApplicationAsync(
        IReadOnlyCollection<Guid> applicationIds, CancellationToken cancellationToken = default)
    {
        if (applicationIds.Count == 0)
            return new Dictionary<Guid, string>();

        var pairs = await (
            from a in _db.Applications.AsNoTracking()
            where applicationIds.Contains(a.Id)
            join c in _db.Candidates.AsNoTracking() on a.CandidateId equals c.Id
            select new { a.Id, FullName = c.FirstName + " " + c.LastName })
            .ToListAsync(cancellationToken);

        return pairs.ToDictionary(pair => pair.Id, pair => pair.FullName);
    }

    public async Task<IReadOnlyList<Guid>> GetApplicationIdsForCandidateAsync(
        Guid candidateId, CancellationToken cancellationToken = default)
    {
        return await _db.Applications
            .AsNoTracking()
            .Where(a => a.CandidateId == candidateId)
            .Select(a => a.Id)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Guid>> GetApplicationIdsForCandidateAccountAsync(
        Guid candidateAccountId, CancellationToken cancellationToken = default)
    {
        return await _db.Applications
            .AsNoTracking()
            .IgnoreQueryFilters()
            .Where(a => a.CandidateAccountId == candidateAccountId)
            .Select(a => a.Id)
            .ToListAsync(cancellationToken);
    }

    public async Task<int> CountApplicationsSinceAsync(
        DateTime sinceUtc, CancellationToken cancellationToken = default)
    {
        return await _db.Applications
            .AsNoTracking()
            .CountAsync(a => a.AppliedAtUtc >= sinceUtc, cancellationToken);
    }

    public async Task<IReadOnlyDictionary<Guid, int>> CountApplicationsByJobAsync(
        IReadOnlyCollection<Guid> jobIds, CancellationToken cancellationToken = default)
    {
        if (jobIds.Count == 0)
            return new Dictionary<Guid, int>();

        return await _db.Applications
            .AsNoTracking()
            .Where(a => jobIds.Contains(a.JobId))
            .GroupBy(a => a.JobId)
            .Select(group => new { JobId = group.Key, Count = group.Count() })
            .ToDictionaryAsync(row => row.JobId, row => row.Count, cancellationToken);
    }

    public async Task<IReadOnlySet<Guid>> GetTenantsWithResponseBadgeAsync(
        IReadOnlyCollection<Guid> tenantIds, DateTime nowUtc, CancellationToken cancellationToken = default)
    {
        if (tenantIds.Count == 0)
            return new HashSet<Guid>();

        var applications = _db.Applications
            .AsNoTracking()
            .IgnoreQueryFilters()
            .Where(a => !a.IsDeleted && tenantIds.Contains(a.TenantId));
        var counts = await ResponseBadge.CountAsync(
            applications, _db.PipelineStages.AsNoTracking().IgnoreQueryFilters(), nowUtc, cancellationToken);

        return counts
            .Where(c => ResponseBadge.Evaluate(c.Counted, c.Answered) == ResponseBadgeState.Earned)
            .Select(c => c.TenantId)
            .ToHashSet();
    }

    public async Task<int> CountActiveCandidatesAsync(CancellationToken cancellationToken = default)
    {
        // Counts distinct candidates, not applications.
        return await _db.Applications
            .AsNoTracking()
            .Where(a => a.Status == ApplicationStatus.Active)
            .Select(a => a.CandidateId)
            .Distinct()
            .CountAsync(cancellationToken);
    }
}
