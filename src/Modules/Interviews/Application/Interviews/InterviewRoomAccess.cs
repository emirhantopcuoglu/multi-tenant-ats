using Ats.Modules.Interviews.Domain;
using Ats.Shared.Contracts.Applications;

namespace Ats.Modules.Interviews.Application.Interviews;

public enum InterviewRoomRole { Candidate, Interviewer }

// Unavailable covers every non-Scheduled status, so visitors don't see the internal lifecycle.
public enum InterviewRoomState { TooEarly, Open, Ended, Unavailable }

// TenantId is the company user's own tenant, from their token; null for a candidate.
public sealed record InterviewRoomCaller(InterviewRoomRole Role, Guid UserId, Guid? TenantId);

public sealed record InterviewRoomFacts(
    Interview Interview, ApplicationForScheduling Application, bool IsCallerActive);

// HasAccess false is answered like a missing room, so a stranger learns nothing.
public sealed record InterviewRoomDecision(bool HasAccess, InterviewRoomState State);

// The one place the room's access rules live; the REST endpoints and the call connection both ask it.
public static class InterviewRoomAccess
{
    public static InterviewRoomDecision Evaluate(
        InterviewRoomCaller caller, InterviewRoomFacts facts, DateTime nowUtc) =>
        new(HasAccess(caller, facts), ResolveState(facts.Interview, nowUtc));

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

    private static InterviewRoomState ResolveState(Interview interview, DateTime nowUtc) =>
        interview.Status != InterviewStatus.Scheduled ? InterviewRoomState.Unavailable
        : nowUtc < interview.RoomOpensAtUtc ? InterviewRoomState.TooEarly
        : nowUtc > interview.RoomClosesAtUtc ? InterviewRoomState.Ended
        : InterviewRoomState.Open;
}
