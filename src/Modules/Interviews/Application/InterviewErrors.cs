using Ats.Shared.Kernel;

namespace Ats.Modules.Interviews.Application;

public static class InterviewErrors
{
    public static readonly Error ApplicationNotFound =
        new("interview.application_not_found", "The application to schedule an interview for was not found.");

    public static readonly Error ApplicationNotActive =
        new("interview.application_not_active", "Interviews can only be scheduled for an active application.");

    public static readonly Error NotFound =
        new("interview.not_found", "Interview not found.");

    public static Error InvalidOperation(string message) =>
        new("interview.invalid_operation", message);

    // 409: the request is valid but the interview's state or the clock no longer allows it.
    // The UI uses it to say the page is stale.
    public static Error TransitionNotAllowed(string message) =>
        new("interview.transition_not_allowed", message);

    public static readonly Error FeedbackNotEligible =
        new("interview.feedback_not_eligible", "Feedback can only be submitted once the interview has taken place.");

    public static readonly Error DuplicateFeedback =
        new("interview.duplicate_feedback", "Feedback has already been submitted by this interviewer for this interview.");

    public static readonly Error InterviewerConflict =
        new("interview.interviewer_conflict", "An interviewer already has another interview at this time.");

    public static readonly Error CandidateConflict =
        new("interview.candidate_conflict", "The candidate already has another interview at this time.");

    // 409: the caller is a participant, but the room is not open now. GET on the room says why.
    public static readonly Error RoomNotOpen =
        new("interview.room_not_open", "The interview room is not open.");

    // 409: every seat for the caller's role is taken.
    public static readonly Error RoomFull =
        new("interview.room_full", "The interview room is full.");

    // Refused by the hub: the caller is in the call in another tab or on another device. Joining again
    // with the move flag closes that one.
    public static readonly Error RoomJoinedElsewhere =
        new("interview.room_joined_elsewhere", "You are already in this call in another tab or on another device.");

    // 403: the caller is in the room but not on the panel, so the call isn't theirs to end.
    public static readonly Error RoomEndNotAllowed =
        new("interview.room_end_not_allowed", "Only an interviewer can end the call for everyone.");

    // 503: the ticket store is down. Entry is refused rather than allowed unchecked.
    public static readonly Error RoomTicketUnavailable =
        new("interview.room_ticket_unavailable", "The interview room can't be joined right now. Please try again shortly.");
}
