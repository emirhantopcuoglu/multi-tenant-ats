using Ats.Modules.Interviews.Application.Interviews;

namespace Ats.Modules.Interviews.Api;

// IsConnected is false while the seat is held for someone whose connection dropped. People choose their
// own Name, so the role has to be shown next to it.
public sealed record RoomParticipant(
    Guid SessionId, InterviewRoomRole Role, string Name, bool IsConnected, bool IsCameraOn, bool IsSharingScreen);

// Everyone in the room, the receiver included. A list with a lower version than one already seen is old.
public sealed record RoomParticipants(long Version, IReadOnlyList<RoomParticipant> Participants);

// Type is "offer" or "answer", as in WebRTC.
public sealed record SessionDescription(string Type, string Sdp);

// An empty Candidate is WebRTC's "no more candidates".
public sealed record IceCandidate(string Candidate, string? SdpMid, int? SdpMLineIndex, string? UsernameFragment);

// What the call connection sends to the browser.
public interface IInterviewRoomClient
{
    Task Joined(Guid sessionId, RoomParticipants room, InterviewRoomRelayCredential relay);

    Task ParticipantsChanged(RoomParticipants room);

    Task DescriptionReceived(Guid fromSessionId, SessionDescription description);

    Task IceCandidateReceived(Guid fromSessionId, IceCandidate candidate);

    // Sent just before the server closes the connection of someone who may no longer stay.
    Task Removed(InterviewRoomRemoval reason);
}
