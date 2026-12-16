using Ats.Modules.Applications.Domain;
using Microsoft.EntityFrameworkCore;

// Alias because "Application" is also this namespace.
using ApplicationEntity = Ats.Modules.Applications.Domain.Application;

namespace Ats.Modules.Applications.Application.Applications;

public enum ResponseBadgeState { NotEnoughApplications, BelowTarget, Earned }

public sealed record ResponseCounts(Guid TenantId, int Counted, int Answered);

// A company that answers most of its applicants gets the badge; one that doesn't just has none, and its
// rate is never shown publicly. An answer is what the candidate sees: a stage change, a rejection or a
// hire, and each of them moves the application off its first stage.
public static class ResponseBadge
{
    public const int WindowMonths = 12;
    // The company gets this long to answer before an application counts.
    public const int CountedAfterDays = 14;
    public const int MinimumApplications = 20;
    public const int RequiredPercent = 75;

    // Whole numbers, so 15 of 20 is exactly 75%.
    public static ResponseBadgeState Evaluate(int counted, int answered)
    {
        if (counted < MinimumApplications)
            return ResponseBadgeState.NotEnoughApplications;

        return answered * 100 >= counted * RequiredPercent
            ? ResponseBadgeState.Earned
            : ResponseBadgeState.BelowTarget;
    }

    // Per tenant in the given applications. Withdrawn ones are left out: the candidate closed them,
    // often before the company had a chance to answer. IgnoreQueryFilters on either query turns the
    // filters off for the whole query, so pass both filtered, or both unfiltered with the tenant and
    // soft delete checked by hand.
    internal static Task<List<ResponseCounts>> CountAsync(
        IQueryable<ApplicationEntity> applications, IQueryable<PipelineStage> stages, DateTime nowUtc,
        CancellationToken ct)
    {
        var countedFrom = nowUtc.AddMonths(-WindowMonths);
        var countedUntil = nowUtc.AddDays(-CountedAfterDays);

        return (
                from a in applications
                where a.AppliedAtUtc >= countedFrom && a.AppliedAtUtc <= countedUntil
                      && a.Status != ApplicationStatus.Withdrawn
                join s in stages on a.CurrentStageId equals s.Id
                group s.Type by a.TenantId
                into byTenant
                select new ResponseCounts(
                    byTenant.Key, byTenant.Count(), byTenant.Count(type => type != PipelineStageType.Initial)))
            .ToListAsync(ct);
    }
}
