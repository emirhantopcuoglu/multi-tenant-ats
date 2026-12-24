using Ats.Modules.Interviews.Application.Interviews;
using Microsoft.AspNetCore.SignalR;

namespace Ats.Modules.Interviews.Api;

// The room list as the browsers see it, sent by the hub and by the sweep that frees held seats.
internal static class InterviewRoomBroadcast
{
    public static Task ParticipantsChangedAsync(
        IHubClients<IInterviewRoomClient> clients, InterviewRoomRoster roster, string? exceptConnectionId = null)
    {
        var connectionIds = roster.Seats
            .Select(seat => seat.ConnectionId)
            .OfType<string>()
            .Where(connectionId => connectionId != exceptConnectionId)
            .ToList();
        return clients.Clients(connectionIds).ParticipantsChanged(ToParticipants(roster));
    }

    public static RoomParticipants ToParticipants(InterviewRoomRoster roster) =>
        new(
            roster.Version,
            roster.Seats
                .Select(seat => new RoomParticipant(
                    seat.SessionId, seat.Caller.Role, seat.CallerName, seat.IsConnected, seat.IsCameraOn,
                    seat.IsSharingScreen))
                .ToList());
}
