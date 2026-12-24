using Ats.Shared.Contracts.Applications;
using Ats.Shared.Contracts.CandidateAccounts;
using Ats.Shared.Contracts.Tenants;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Interviews.Application.Interviews;

// No ambient tenant: the token identifies the row, and InterviewRoomAccess then checks the caller.
public sealed class InterviewRoomAccessLoader
{
    // Company users' names have no limit of their own, and this one goes out with every change in the room.
    public const int MaxNameLength = 200;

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

        var (isActive, name) = await ReadAccountAsync(caller, ct);
        return new InterviewRoomFacts(interview, application, isActive, name);
    }

    // Read here rather than trusted from the sign-in: the call connection stays open long after it.
    private async Task<(bool IsActive, string Name)> ReadAccountAsync(InterviewRoomCaller caller, CancellationToken ct)
    {
        if (caller.Role == InterviewRoomRole.Candidate)
        {
            var account = await _candidateAccounts.GetByIdAsync(caller.UserId, ct);
            return account is { IsActive: true } ? (true, FullName(account.FirstName, account.LastName)) : (false, "");
        }

        var user = caller.TenantId is { } tenantId
            ? await _tenants.GetActiveUserAsync(tenantId, caller.UserId, ct)
            : null;
        return user is null ? (false, "") : (true, FullName(user.FirstName, user.LastName));
    }

    private static string FullName(string firstName, string lastName)
    {
        var name = $"{firstName} {lastName}".Trim();
        return name.Length <= MaxNameLength ? name : name[..MaxNameLength];
    }
}
