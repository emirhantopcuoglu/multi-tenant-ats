namespace Ats.Modules.Interviews.Application.Interviews;

// What a browser needs to reach the call relay; the fields match WebRTC's RTCIceServer.
public sealed record InterviewRoomRelayCredential(IReadOnlyList<string> Urls, string Username, string Credential);

// The relay checks a credential on its own, so nothing is stored.
public interface IInterviewRoomRelayCredentials
{
    InterviewRoomRelayCredential Issue(InterviewRoomCaller caller, Guid interviewId, DateTime expiresAtUtc);
}
