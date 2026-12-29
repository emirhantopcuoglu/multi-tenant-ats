using Ats.Modules.Jobs.Domain;
using Ats.Shared.Contracts.Applications;
using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Jobs.Application.Jobs;

// The projections spell out Job.CanBeRepublished, because EF can't translate the property.
public sealed record JobDto(
    Guid Id, string Title, string Department, string City, string? Country,
    string EmploymentType, string ExperienceLevel, string WorkArrangement, string Status,
    string Slug, DateTime CreatedAtUtc, DateTime? PublishedAtUtc, DateTime? ExpiresAtUtc, string? CloseReason,
    bool CanBeRepublished);

// The company's own list. The public list uses JobDto, so the count stays private.
public sealed record JobListItemDto(
    Guid Id, string Title, string Department, string City, string? Country,
    string EmploymentType, string ExperienceLevel, string WorkArrangement, string Status,
    string Slug, DateTime CreatedAtUtc, DateTime? ExpiresAtUtc, string? CloseReason, bool CanBeRepublished,
    int ApplicationCount)
{
    public static JobListItemDto From(JobDto job, int applicationCount) => new(
        job.Id, job.Title, job.Department, job.City, job.Country, job.EmploymentType,
        job.ExperienceLevel, job.WorkArrangement, job.Status, job.Slug, job.CreatedAtUtc,
        job.ExpiresAtUtc, job.CloseReason, job.CanBeRepublished, applicationCount);
}

// Adds the fields the edit form needs. PublishedAtUtc is the public posting date; null for drafts.
public sealed record JobDetailDto(
    Guid Id, string Title, string Description, string Department, string City, string? Country,
    string EmploymentType, string ExperienceLevel, string WorkArrangement, string Status, string Slug,
    decimal? SalaryMin, decimal? SalaryMax, string? SalaryCurrency, DateTime CreatedAtUtc,
    DateTime? PublishedAtUtc, DateTime? ExpiresAtUtc, string? CloseReason, bool CanBeRepublished, uint Version,
    IReadOnlyList<Benefit> Benefits);

public sealed record GetJobByIdQuery(Guid JobId) : IQuery<JobDetailDto>;

public sealed class GetJobByIdHandler : IQueryHandler<GetJobByIdQuery, JobDetailDto>
{
    private readonly IJobsDbContext _db;
    public GetJobByIdHandler(IJobsDbContext db) => _db = db;

    public async Task<Result<JobDetailDto>> Handle(GetJobByIdQuery query, CancellationToken ct)
    {
        // SalaryRange is an optional owned type, so its columns are null together.
        var job = await _db.Jobs
            .AsNoTracking()
            .Where(j => j.Id == query.JobId)
            .Select(j => new JobDetailDto(
                j.Id, j.Title, j.Description, j.Department, j.City, j.Country,
                j.EmploymentType.ToString(), j.ExperienceLevel.ToString(), j.WorkArrangement.ToString(),
                j.Status.ToString(), j.Slug,
                j.SalaryRange == null ? null : (decimal?)j.SalaryRange.Min,
                j.SalaryRange == null ? null : (decimal?)j.SalaryRange.Max,
                j.SalaryRange == null ? null : j.SalaryRange.Currency,
                j.CreatedAtUtc, j.PublishedAtUtc, j.ExpiresAtUtc,
                j.CloseReason == null ? null : j.CloseReason.ToString(),
                j.Status == JobStatus.Closed && j.CloseReason == JobCloseReason.Expired && j.RepublishedAtUtc == null,
                j.Version, j.Benefits))
            .FirstOrDefaultAsync(ct);

        return job is null
            ? Result.Failure<JobDetailDto>(JobErrors.NotFound)
            : Result.Success(job);
    }
}

public sealed record ListJobsQuery(
    int Page = 1, int PageSize = 20, string? Status = null, string? Search = null)
    : IQuery<PagedResult<JobListItemDto>>;

public sealed class ListJobsHandler : IQueryHandler<ListJobsQuery, PagedResult<JobListItemDto>>
{
    private readonly IJobsDbContext _db;
    private readonly IApplicationDirectory _applications;

    public ListJobsHandler(IJobsDbContext db, IApplicationDirectory applications)
    {
        _db = db;
        _applications = applications;
    }

    public async Task<Result<PagedResult<JobListItemDto>>> Handle(ListJobsQuery query, CancellationToken ct)
    {
        var page = query.Page < 1 ? 1 : query.Page;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var jobs = _db.Jobs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Status)
            && Enum.TryParse<JobStatus>(query.Status, true, out var status))
            jobs = jobs.Where(j => j.Status == status);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            // Translates to lower(Title) LIKE without depending on Npgsql's ILike.
            var term = query.Search.Trim().ToLower();
            jobs = jobs.Where(j => j.Title.ToLower().Contains(term));
        }

        var totalCount = await jobs.CountAsync(ct);

        var rows = await jobs
            .OrderByDescending(j => j.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(j => new JobDto(
                j.Id, j.Title, j.Department, j.City, j.Country,
                j.EmploymentType.ToString(), j.ExperienceLevel.ToString(), j.WorkArrangement.ToString(),
                j.Status.ToString(), j.Slug, j.CreatedAtUtc, j.PublishedAtUtc, j.ExpiresAtUtc,
                j.CloseReason == null ? null : j.CloseReason.ToString(),
                j.Status == JobStatus.Closed && j.CloseReason == JobCloseReason.Expired && j.RepublishedAtUtc == null))
            .ToListAsync(ct);

        // One grouped query for the whole page.
        var applicationCounts = await _applications.CountApplicationsByJobAsync(
            rows.Select(j => j.Id).ToList(), ct);
        var items = rows
            .Select(j => JobListItemDto.From(j, applicationCounts.GetValueOrDefault(j.Id)))
            .ToList();

        return Result.Success(new PagedResult<JobListItemDto>(items, page, pageSize, totalCount));
    }
}

// Only published jobs. The tenant comes from the global query filter.
public sealed record ListPublicJobsQuery(int Page = 1, int PageSize = 20)
    : IQuery<PagedResult<JobDto>>;

public sealed class ListPublicJobsHandler : IQueryHandler<ListPublicJobsQuery, PagedResult<JobDto>>
{
    private readonly IJobsDbContext _db;
    public ListPublicJobsHandler(IJobsDbContext db) => _db = db;

    public async Task<Result<PagedResult<JobDto>>> Handle(ListPublicJobsQuery query, CancellationToken ct)
    {
        var page = query.Page < 1 ? 1 : query.Page;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var jobs = _db.Jobs
            .AsNoTracking()
            .Where(j => j.Status == JobStatus.Published);

        var totalCount = await jobs.CountAsync(ct);

        var items = await jobs
            .OrderByDescending(j => j.PublishedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(j => new JobDto(
                j.Id, j.Title, j.Department, j.City, j.Country,
                j.EmploymentType.ToString(), j.ExperienceLevel.ToString(), j.WorkArrangement.ToString(),
                j.Status.ToString(), j.Slug, j.CreatedAtUtc, j.PublishedAtUtc, j.ExpiresAtUtc,
                j.CloseReason == null ? null : j.CloseReason.ToString(),
                j.Status == JobStatus.Closed && j.CloseReason == JobCloseReason.Expired && j.RepublishedAtUtc == null))
            .ToListAsync(ct);

        return Result.Success(new PagedResult<JobDto>(items, page, pageSize, totalCount));
    }
}

// ApplicationCount is every application the job received, withdrawn and rejected ones included.
public sealed record PublicJobDetailDto(
    Guid Id, string Title, string Description, string Department, string City, string? Country,
    string EmploymentType, string ExperienceLevel, string WorkArrangement, string Status, string Slug,
    decimal? SalaryMin, decimal? SalaryMax, string? SalaryCurrency, DateTime CreatedAtUtc,
    DateTime? PublishedAtUtc, DateTime? ExpiresAtUtc, string? CloseReason, bool CanBeRepublished, uint Version,
    IReadOnlyList<Benefit> Benefits, int ApplicationCount)
{
    public static PublicJobDetailDto From(JobDetailDto job, int applicationCount) => new(
        job.Id, job.Title, job.Description, job.Department, job.City, job.Country, job.EmploymentType,
        job.ExperienceLevel, job.WorkArrangement, job.Status, job.Slug, job.SalaryMin, job.SalaryMax,
        job.SalaryCurrency, job.CreatedAtUtc, job.PublishedAtUtc, job.ExpiresAtUtc, job.CloseReason,
        job.CanBeRepublished, job.Version, job.Benefits, applicationCount);
}

// A closed job stays readable for a week so candidates who applied can still open it, but why it closed
// stays private. Drafts, archived jobs and jobs closed before that read as not found.
public sealed record GetPublicJobBySlugQuery(string Slug) : IQuery<PublicJobDetailDto>;

public sealed class GetPublicJobBySlugHandler : IQueryHandler<GetPublicJobBySlugQuery, PublicJobDetailDto>
{
    private const int ClosedJobVisibleDays = 7;

    private readonly IJobsDbContext _db;
    private readonly IApplicationDirectory _applications;

    public GetPublicJobBySlugHandler(IJobsDbContext db, IApplicationDirectory applications)
    {
        _db = db;
        _applications = applications;
    }

    public async Task<Result<PublicJobDetailDto>> Handle(GetPublicJobBySlugQuery query, CancellationToken ct)
    {
        var closedSinceUtc = DateTime.UtcNow.AddDays(-ClosedJobVisibleDays);

        var job = await _db.Jobs
            .AsNoTracking()
            .Where(j => j.Slug == query.Slug
                        && (j.Status == JobStatus.Published
                            || (j.Status == JobStatus.Closed && j.ClosedAtUtc >= closedSinceUtc)))
            .Select(j => new JobDetailDto(
                j.Id, j.Title, j.Description, j.Department, j.City, j.Country,
                j.EmploymentType.ToString(), j.ExperienceLevel.ToString(), j.WorkArrangement.ToString(),
                j.Status.ToString(), j.Slug,
                j.SalaryRange == null ? null : (decimal?)j.SalaryRange.Min,
                j.SalaryRange == null ? null : (decimal?)j.SalaryRange.Max,
                j.SalaryRange == null ? null : j.SalaryRange.Currency,
                j.CreatedAtUtc, j.PublishedAtUtc, j.ExpiresAtUtc,
                null, false, j.Version, j.Benefits))
            .FirstOrDefaultAsync(ct);

        if (job is null)
            return Result.Failure<PublicJobDetailDto>(JobErrors.NotFound);

        var counts = await _applications.CountApplicationsByJobAsync([job.Id], ct);
        return Result.Success(PublicJobDetailDto.From(job, counts.GetValueOrDefault(job.Id)));
    }
}
