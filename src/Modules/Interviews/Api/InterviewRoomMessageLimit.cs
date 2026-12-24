using System.Threading.RateLimiting;
using Ats.Modules.Interviews.Api.Authorization;
using Ats.Modules.Interviews.Application.Interviews;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace Ats.Modules.Interviews.Api;

// SignalR lets a connection call the hub as often as it likes. Counted per person rather than per
// connection, so connecting again is no fresh start.
public sealed class InterviewRoomMessageLimit : IHubFilter, IDisposable
{
    // Joining a full room took Chrome 22 messages, and a new network path every 5 seconds nearly as many.
    public const int Burst = 200;
    public const int RefillPerSecond = 20;

    private const string CutOffKey = "cut-off";

    private readonly PartitionedRateLimiter<InterviewRoomCaller> _limiter =
        PartitionedRateLimiter.Create<InterviewRoomCaller, InterviewRoomCaller>(caller =>
            RateLimitPartition.GetTokenBucketLimiter(caller, _ => new TokenBucketRateLimiterOptions
            {
                TokenLimit = Burst,
                TokensPerPeriod = RefillPerSecond,
                ReplenishmentPeriod = TimeSpan.FromSeconds(1)
            }));

    private readonly ILogger<InterviewRoomMessageLimit> _logger;

    public InterviewRoomMessageLimit(ILogger<InterviewRoomMessageLimit> logger) => _logger = logger;

    // Closed rather than just refused: every message still costs its parsing.
    public async ValueTask<object?> InvokeMethodAsync(
        HubInvocationContext invocationContext, Func<HubInvocationContext, ValueTask<object?>> next)
    {
        var caller = InterviewRoomPrincipal.Read(invocationContext.Context.User!).Caller;
        using var lease = _limiter.AttemptAcquire(caller);
        if (lease.IsAcquired)
            return await next(invocationContext);

        // SignalR still brings what had arrived before the abort.
        if (invocationContext.Context.Items.TryAdd(CutOffKey, true))
            _logger.LogWarning(
                "{Role} {UserId} sent too many call messages and was disconnected.", caller.Role, caller.UserId);
        invocationContext.Context.Abort();
        return null;
    }

    public void Dispose() => _limiter.Dispose();
}
