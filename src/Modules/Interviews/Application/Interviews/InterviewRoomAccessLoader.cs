using Ats.Shared.Contracts.Applications;
using Ats.Shared.Contracts.CandidateAccounts;
using Ats.Shared.Contracts.Tenants;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Interviews.Application.Interviews;

// No ambient tenant: the token identifies the row, and InterviewRoomAccess then checks the caller.
public sealed class InterviewRoomAccessLoader
{
    private readonly IInterviewsDbContext _db;
    private readonly IApplicationDirectory _applications;
    private readonly ICandidateAccountReader _candidateAccounts;
    private readonly ITenantDirectory _tenants;

    public InterviewRoomAccessLoader(
        IInterviewsDbContext db,
        IApplicationDirectory applications,
        ICandidateAccountReader candidateAccounts,
        ITenantDirectory tenants)
    {
        _db = db;
        _applications = applications;
        _candidateAccounts = candidateAccounts;
        _tenants = tenants;
    }

    // Null when no room is behind the token.
    public async Task<InterviewRoomFacts?> LoadAsync(
        string roomToken, InterviewRoomCaller caller, CancellationToken ct)
    {
        // IgnoreQueryFilters drops the soft-delete filter too, so that one is checked by hand.
        var interview = await _db.Interviews
            .AsNoTracking()
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(i => i.RoomToken == roomToken && !i.IsDeleted, ct);

        if (interview is null)
            return null;

        var application = await _applications.GetForSchedulingAsync(interview.TenantId, interview.ApplicationId, ct);
        if (application is null)
            return null;

        return new InterviewRoomFacts(interview, application, await IsActiveAsync(caller, ct));
    }

    // Read here rather than trusted from the sign-in: the call connection stays open long after it.
    private async Task<bool> IsActiveAsync(InterviewRoomCaller caller, CancellationToken ct)
    {
        if (caller.Role == InterviewRoomRole.Candidate)
        {
            var account = await _candidateAccounts.GetByIdAsync(caller.UserId, ct);
            return account is { IsActive: true };
        }

        return caller.TenantId is { } tenantId
               && await _tenants.IsActiveUserAsync(tenantId, caller.UserId, ct);
    }
}
