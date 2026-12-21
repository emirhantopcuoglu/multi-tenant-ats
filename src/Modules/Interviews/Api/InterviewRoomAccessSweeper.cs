using Ats.Modules.Interviews.Application.Interviews;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Ats.Modules.Interviews.Api;

// Closes call connections that weren't renewed in time or have reached the room's stay limit, and frees
// the seats of people who dropped and didn't come back.
public sealed class InterviewRoomAccessSweeper : BackgroundService
{
    // Often enough that a held seat goes close to its 30 seconds; access is only checked this often too.
    private static readonly TimeSpan SweepInterval = TimeSpan.FromSeconds(5);

    private readonly InterviewRoomSeats _seats;
    private readonly IHubContext<InterviewRoomHub, IInterviewRoomClient> _hub;
    private readonly ILogger<InterviewRoomAccessSweeper> _logger;

    public InterviewRoomAccessSweeper(
        InterviewRoomSeats seats, IHubContext<InterviewRoomHub, IInterviewRoomClient> hub,
        ILogger<InterviewRoomAccessSweeper> logger)
    {
        _seats = seats;
        _hub = hub;
        _logger = logger;
    }

    public async Task SweepAsync(DateTime nowUtc)
    {
        _seats.CloseExpired(nowUtc);
        foreach (var roster in _seats.ExpireHolds(nowUtc))
            await InterviewRoomBroadcast.ParticipantsChangedAsync(_hub.Clients, roster);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(SweepInterval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            // Logged and tried again on the next tick: an exception leaving here would stop the whole API.
            try
            {
                await SweepAsync(DateTime.UtcNow);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Sweeping interview room connections failed.");
            }
        }
    }
}
