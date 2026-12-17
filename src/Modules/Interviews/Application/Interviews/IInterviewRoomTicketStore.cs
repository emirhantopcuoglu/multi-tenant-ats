namespace Ats.Modules.Interviews.Application.Interviews;

// Whoever takes a ticket checks access again before letting the caller in.
public sealed record InterviewRoomTicketClaims(string RoomToken, InterviewRoomCaller Caller);

// A browser can't send headers on a WebSocket, so without these the sign-in token would go in the URL.
public interface IInterviewRoomTicketStore
{
    // Null when the store can't be reached.
    Task<string?> IssueAsync(InterviewRoomTicketClaims claims);

    // Single use: removes the ticket as it reads it. Null if unknown, expired, used or unreachable.
    Task<InterviewRoomTicketClaims?> ConsumeAsync(string ticket);
}
