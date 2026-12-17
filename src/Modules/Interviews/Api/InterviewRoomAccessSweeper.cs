using Ats.Modules.Interviews.Application.Interviews;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Ats.Modules.Interviews.Api;

// Closes call connections that weren't renewed in time or have reached the room's stay limit.
public sealed class InterviewRoomAccessSweeper : BackgroundService
{
    // Access lasts 15 minutes and is renewed every 10, so half a minute late changes nothing.
    private static readonly TimeSpan SweepInterval = TimeSpan.FromSeconds(30);

    private readonly InterviewRoomSeats _seats;
    private readonly ILogger<InterviewRoomAccessSweeper> _logger;

    public InterviewRoomAccessSweeper(InterviewRoomSeats seats, ILogger<InterviewRoomAccessSweeper> logger)
    {
        _seats = seats;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(SweepInterval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            // Logged and tried again on the next tick: an exception leaving here would stop the whole API.
            try
            {
                _seats.CloseExpired(DateTime.UtcNow);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Closing expired interview room connections failed.");
            }
        }
    }
}
