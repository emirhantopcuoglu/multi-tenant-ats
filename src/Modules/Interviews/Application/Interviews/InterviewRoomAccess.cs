using Ats.Modules.Interviews.Domain;
using Ats.Shared.Contracts.Applications;

namespace Ats.Modules.Interviews.Application.Interviews;

public enum InterviewRoomRole { Candidate, Interviewer }

// Unavailable covers every non-Scheduled status, so visitors don't see the internal lifecycle.
public enum InterviewRoomState { TooEarly, Open, Ended, Unavailable }

// TenantId is the company user's own tenant, from their token; null for a candidate.
public sealed record InterviewRoomCaller(InterviewRoomRole Role, Guid UserId, Guid? TenantId);

// CallerName is only for showing; the access rules don't read it.
public sealed record InterviewRoomFacts(
    Interview Interview, ApplicationForScheduling Application, bool IsCallerActive, string CallerName);

// HasAccess false is answered like a missing room, so a stranger learns nothing. State is about joining;
// CanStay is for someone already in the call, who may stay past the joining window.
public sealed record InterviewRoomDecision(bool HasAccess, InterviewRoomState State, bool CanStay);

// The one place the room's access rules live; the REST endpoints and the call connection both ask it.
public static class InterviewRoomAccess
{
    // How long a call connection stays open after a passed check. The client renews every 10 minutes, so
    // one late renewal doesn't cut the call.
    public static readonly TimeSpan AccessLifetime = TimeSpan.FromMinutes(15);

    public static InterviewRoomDecision Evaluate(
        InterviewRoomCaller caller, InterviewRoomFacts facts, DateTime nowUtc)
    {
        var hasAccess = HasAccess(caller, facts);
        return new InterviewRoomDecision(
            hasAccess, ResolveState(facts.Interview, nowUtc), hasAccess && IsWithinStay(facts.Interview, nowUtc));
    }

    // The interviewers run the call; the candidate can leave it but not close it for the others.
    public static bool CanEndForEveryone(InterviewRoomCaller caller) => caller.Role == InterviewRoomRole.Interviewer;

    public static DateTime AccessExpiresAtUtc(Interview interview, DateTime nowUtc)
    {
        var lifetimeEnd = nowUtc + AccessLifetime;
        return lifetimeEnd < interview.RoomStayUntilUtc ? lifetimeEnd : interview.RoomStayUntilUtc;
    }

    // Phone screens have no room token to look up; the type check holds even if one ever gets one.
    private static bool HasAccess(InterviewRoomCaller caller, InterviewRoomFacts facts) =>
        facts.IsCallerActive
        && Interview.UsesRoom(facts.Interview.Type)
        && IsParticipant(caller, facts);

    // Being a recruiter or an admin is not enough: only the panel, and only in the interview's tenant.
    private static bool IsParticipant(InterviewRoomCaller caller, InterviewRoomFacts facts) =>
        caller.Role switch
        {
            InterviewRoomRole.Candidate => facts.Application.CandidateAccountId == caller.UserId,
            InterviewRoomRole.Interviewer => caller.TenantId == facts.Interview.TenantId
                                             && facts.Interview.InterviewerUserIds.Contains(caller.UserId),
            _ => false
        };

    // An ended room is checked by its flag, not its time: right after ending, the clock may not have moved.
    private static InterviewRoomState ResolveState(Interview interview, DateTime nowUtc) =>
        interview.Status != InterviewStatus.Scheduled ? InterviewRoomState.Unavailable
        : interview.IsRoomEnded ? InterviewRoomState.Ended
        : nowUtc < interview.RoomOpensAtUtc ? InterviewRoomState.TooEarly
        : nowUtc > interview.RoomClosesAtUtc ? InterviewRoomState.Ended
        : InterviewRoomState.Open;

    private static bool IsWithinStay(Interview interview, DateTime nowUtc) =>
        interview.Status == InterviewStatus.Scheduled
        && !interview.IsRoomEnded
        && nowUtc >= interview.RoomOpensAtUtc
        && nowUtc <= interview.RoomStayUntilUtc;
}
