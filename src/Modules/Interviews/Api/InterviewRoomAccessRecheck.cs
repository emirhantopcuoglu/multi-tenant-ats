using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace Ats.Modules.Interviews.Api;

public sealed class InterviewRoomAccessRecheck : IInterviewRoomAccessRecheck
{
    private readonly InterviewRoomSeats _seats;
    private readonly InterviewRoomAccessLoader _loader;
    private readonly IHubContext<InterviewRoomHub, IInterviewRoomClient> _hub;
    private readonly ILogger<InterviewRoomAccessRecheck> _logger;

    public InterviewRoomAccessRecheck(
        InterviewRoomSeats seats, InterviewRoomAccessLoader loader,
        IHubContext<InterviewRoomHub, IInterviewRoomClient> hub, ILogger<InterviewRoomAccessRecheck> logger)
    {
        _seats = seats;
        _loader = loader;
        _hub = hub;
        _logger = logger;
    }

    // No request token: the change is saved by now, and the room follows it even if the request was
    // dropped. For the same reason a failure here must not fail the change.
    public async Task RecheckAsync(Interview interview, InterviewRoomRemoval reason)
    {
        if (interview.RoomToken is null)
            return;

        try
        {
            var leaving = await WhoCannotStayAsync(
                interview.RoomToken, _seats.CallersIn(interview.Id), CancellationToken.None);
            var removed = _seats.RemoveFrom(interview.Id, leaving);
            if (removed is not null)
                await SendOutAsync(removed, reason);
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex, "Sending people out of the room of interview {InterviewId} failed; they leave at their next access check.",
                interview.Id);
        }
    }

    // The same checks as joining, so the rules stay in one place.
    private async Task<List<InterviewRoomCaller>> WhoCannotStayAsync(
        string roomToken, IReadOnlyList<InterviewRoomCaller> callers, CancellationToken ct)
    {
        var nowUtc = DateTime.UtcNow;
        var leaving = new List<InterviewRoomCaller>();
        foreach (var caller in callers)
        {
            var facts = await _loader.LoadAsync(roomToken, caller, ct);
            if (facts is null || !InterviewRoomAccess.Evaluate(caller, facts, nowUtc).CanStay)
                leaving.Add(caller);
        }

        return leaving;
    }

    // The reason goes out before the close. If closing cuts it, the browser finds out it is out when it
    // tries to come back.
    private async Task SendOutAsync(InterviewRoomRemoved removed, InterviewRoomRemoval reason)
    {
        foreach (var seat in removed.Seats.Where(seat => seat.IsConnected))
        {
            await _hub.Clients.Client(seat.ConnectionId!).Removed(reason);
            seat.Abort();
        }

        await InterviewRoomBroadcast.ParticipantsChangedAsync(_hub.Clients, removed.Roster);
    }
}
