using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Applications.Application.Applications;

// The company's own figures for its progress card. The rule's numbers come along so the card's
// explanation can't drift from the rule. RatePercent is rounded down and null with nothing counted.
public sealed record ResponseRateDto(
    string State,
    int CountedApplications,
    int AnsweredApplications,
    int? RatePercent,
    int MinimumApplications,
    int RequiredPercent,
    int WindowMonths,
    int CountedAfterDays);

public sealed record GetResponseRateQuery(DateTime NowUtc) : IQuery<ResponseRateDto>;

public sealed class GetResponseRateHandler : IQueryHandler<GetResponseRateQuery, ResponseRateDto>
{
    private readonly IApplicationsDbContext _db;
    public GetResponseRateHandler(IApplicationsDbContext db) => _db = db;

    // The query filter keeps both to the current tenant.
    public async Task<Result<ResponseRateDto>> Handle(GetResponseRateQuery query, CancellationToken ct)
    {
        var counts = await ResponseBadge.CountAsync(
            _db.Applications.AsNoTracking(), _db.PipelineStages.AsNoTracking(), query.NowUtc, ct);
        var counted = counts.Sum(c => c.Counted);
        var answered = counts.Sum(c => c.Answered);

        return Result.Success(new ResponseRateDto(
            ResponseBadge.Evaluate(counted, answered).ToString(),
            counted,
            answered,
            counted == 0 ? null : answered * 100 / counted,
            ResponseBadge.MinimumApplications,
            ResponseBadge.RequiredPercent,
            ResponseBadge.WindowMonths,
            ResponseBadge.CountedAfterDays));
    }
}
