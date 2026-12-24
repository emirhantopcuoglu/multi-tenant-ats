using Ats.Modules.Interviews.Api.Authorization;
using Ats.Modules.Interviews.Application;
using Ats.Modules.Interviews.Application.Interviews;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.SignalR;

namespace Ats.Modules.Interviews.Api;

// The call's signaling: who is in the room, and the WebRTC messages between them. Audio and video go
// through the TURN relay, never through here.
[Authorize(AuthenticationSchemes = InterviewRoomTicketAuthenticationHandler.SchemeName)]
public sealed class InterviewRoomHub : Hub<IInterviewRoomClient>
{
    // The session a browser had before its connection dropped, so it can carry on with it.
    public const string ResumeQueryKey = "resume";
    // Set once the person agreed to move the call here from their other tab or device.
    public const string MoveHereQueryKey = "moveHere";

    private const string InvalidMessageCode = "interview.room_message_invalid";

    private readonly InterviewRoomAccessLoader _loader;
    private readonly InterviewRoomSeats _seats;
    private readonly IInterviewRoomTicketStore _tickets;
    private readonly IInterviewRoomRelayCredentials _relay;

    public InterviewRoomHub(
        InterviewRoomAccessLoader loader, InterviewRoomSeats seats, IInterviewRoomTicketStore tickets,
        IInterviewRoomRelayCredentials relay)
    {
        _loader = loader;
        _seats = seats;
        _tickets = tickets;
        _relay = relay;
    }

    // The ticket only says who the caller was when it was issued, so every check runs again here.
    public override async Task OnConnectedAsync()
    {
        var ticket = InterviewRoomPrincipal.Read(Context.User!);
        var nowUtc = DateTime.UtcNow;
        var facts = await _loader.LoadAsync(ticket.RoomToken, ticket.Caller, Context.ConnectionAborted);
        if (facts is null)
            throw new HubException(InterviewErrors.NotFound.Code);

        var taken = _seats.TryTake(
            facts.Interview.Id, ticket.Caller, facts.CallerName, Context.ConnectionId, Context.Abort,
            InterviewRoomAccess.Evaluate(ticket.Caller, facts, nowUtc),
            InterviewRoomAccess.AccessExpiresAtUtc(facts.Interview, nowUtc),
            ClaimOf(Context.GetHttpContext()));
        if (taken.IsFailure)
            throw new HubException(taken.Error.Code);

        var (seat, replaced, roster) = taken.Value;
        // Their other tab or device, which they agreed to leave, or a dead connection of this one.
        replaced?.Abort();
        // Past the stay limit the relay gives out no new address for it, and the sweeper closes this connection.
        var relay = _relay.Issue(seat.Caller, seat.InterviewId, facts.Interview.RoomStayUntilUtc);
        await Clients.Caller.Joined(seat.SessionId, InterviewRoomBroadcast.ToParticipants(roster), relay);
        await InterviewRoomBroadcast.ParticipantsChangedAsync(Clients, roster, exceptConnectionId: seat.ConnectionId);
    }

    // On purpose, so the seat is free at once; a connection that just closes keeps it for a while.
    public async Task Leave()
    {
        var roster = _seats.Leave(Context.ConnectionId);
        if (roster is not null)
            await InterviewRoomBroadcast.ParticipantsChangedAsync(Clients, roster);
    }

    // WebRTC doesn't tell the others that a camera was turned off; they would keep its last picture.
    public async Task SetCameraOn(bool isCameraOn)
    {
        var roster = _seats.SetCameraOn(Context.ConnectionId, isCameraOn);
        if (roster is not null)
            await InterviewRoomBroadcast.ParticipantsChangedAsync(Clients, roster);
    }

    // A shared screen takes the camera's place in the call, so the others can't tell the two apart.
    public async Task SetSharingScreen(bool isSharingScreen)
    {
        var roster = _seats.SetSharingScreen(Context.ConnectionId, isSharingScreen);
        if (roster is not null)
            await InterviewRoomBroadcast.ParticipantsChangedAsync(Clients, roster);
    }

    // A ticket that isn't valid for this connection only leaves the access as it was; a failed check
    // closes the connection.
    public async Task<bool> RenewAccess(string ticket)
    {
        var seat = _seats.SeatOf(Context.ConnectionId);
        if (seat is null)
            return false;

        var renewal = string.IsNullOrEmpty(ticket) ? null : await _tickets.ConsumeAsync(ticket);
        if (renewal is null || renewal != InterviewRoomPrincipal.Read(Context.User!))
            return false;

        var nowUtc = DateTime.UtcNow;
        var facts = await _loader.LoadAsync(renewal.RoomToken, renewal.Caller, Context.ConnectionAborted);
        if (facts is null || !InterviewRoomAccess.Evaluate(renewal.Caller, facts, nowUtc).CanStay)
        {
            Context.Abort();
            return false;
        }

        return _seats.Renew(Context.ConnectionId, InterviewRoomAccess.AccessExpiresAtUtc(facts.Interview, nowUtc));
    }

    public Task SendDescription(Guid toSessionId, SessionDescription description)
    {
        if (description is not { Type: "offer" or "answer", Sdp.Length: > 0 })
            throw new HubException(InvalidMessageCode);

        return RelayAsync(toSessionId, (peer, fromSessionId) => peer.DescriptionReceived(fromSessionId, description));
    }

    public Task SendIceCandidate(Guid toSessionId, IceCandidate candidate)
    {
        if (candidate is not { Candidate: not null, SdpMLineIndex: null or >= 0 })
            throw new HubException(InvalidMessageCode);

        return RelayAsync(toSessionId, (peer, fromSessionId) => peer.IceCandidateReceived(fromSessionId, candidate));
    }

    // A reload, a closed tab and a lost network all look the same here, so the seat is held for a return.
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var roster = _seats.Drop(Context.ConnectionId, DateTime.UtcNow);
        if (roster is not null)
            await InterviewRoomBroadcast.ParticipantsChangedAsync(Clients, roster);
    }

    // The sender is set here, never read from the message. A target that has left or dropped gets
    // nothing: the sender may not have heard yet.
    private Task RelayAsync(Guid toSessionId, Func<IInterviewRoomClient, Guid, Task> send)
    {
        var sender = _seats.SeatOf(Context.ConnectionId);
        if (sender is null)
            return Task.CompletedTask;

        var target = _seats.FindInRoom(sender.InterviewId, toSessionId);
        return target?.ConnectionId is null || target.ConnectionId == sender.ConnectionId
            ? Task.CompletedTask
            : send(Clients.Client(target.ConnectionId), sender.SessionId);
    }

    private static InterviewRoomSeatClaim ClaimOf(HttpContext? httpContext)
    {
        var query = httpContext?.Request.Query;
        return new InterviewRoomSeatClaim(
            Guid.TryParse(query?[ResumeQueryKey], out var sessionId) ? sessionId : null,
            bool.TryParse(query?[MoveHereQueryKey], out var isMovingHere) && isMovingHere);
    }
}
