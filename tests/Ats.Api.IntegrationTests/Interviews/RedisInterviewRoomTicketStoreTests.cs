using System.Security.Cryptography;
using System.Text;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using StackExchange.Redis;

namespace Ats.Api.IntegrationTests.Interviews;

// Against the factory's real Redis.
[Collection(ApiTestCollection.Name)]
public sealed class RedisInterviewRoomTicketStoreTests
{
    private static readonly InterviewRoomTicketClaims Claims = new(
        "room-token", new InterviewRoomCaller(InterviewRoomRole.Candidate, Guid.NewGuid(), TenantId: null));

    private readonly AtsApiFactory _factory;

    public RedisInterviewRoomTicketStoreTests(AtsApiFactory factory) => _factory = factory;

    [Fact]
    public async Task a_ticket_should_work_only_once()
    {
        var store = Store();
        var ticket = (await store.IssueAsync(Claims))!;

        Assert.Equal(Claims, await store.ConsumeAsync(ticket));
        Assert.Null(await store.ConsumeAsync(ticket));
    }

    [Fact]
    public async Task of_several_connections_racing_with_one_ticket_only_one_should_get_it()
    {
        var store = Store();
        var ticket = (await store.IssueAsync(Claims))!;

        var results = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => store.ConsumeAsync(ticket)));

        Assert.Single(results, claims => claims is not null);
    }

    [Fact]
    public async Task an_unknown_ticket_should_be_refused()
    {
        Assert.Null(await Store().ConsumeAsync("not-a-ticket"));
    }

    [Fact]
    public async Task redis_should_hold_only_the_tickets_hash_and_for_at_most_a_minute()
    {
        var ticket = (await Store().IssueAsync(Claims))!;
        var redis = _factory.Services.GetRequiredService<IConnectionMultiplexer>().GetDatabase();
        var hashedKey = $"interview-room:ticket:{Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(ticket)))}";

        var timeToLive = await redis.KeyTimeToLiveAsync(hashedKey);

        Assert.NotNull(timeToLive);
        Assert.InRange(timeToLive.Value, TimeSpan.FromSeconds(1), TimeSpan.FromSeconds(60));
        Assert.False(await redis.KeyExistsAsync($"interview-room:ticket:{ticket}"));
        Assert.DoesNotContain(ticket, (await redis.StringGetAsync(hashedKey)).ToString());
    }

    [Fact]
    public async Task with_redis_down_no_ticket_should_be_issued_or_accepted()
    {
        // Nothing listens on port 1. Fails fast like the app's own connection while Redis is down.
        var options = new ConfigurationOptions
        {
            EndPoints = { "127.0.0.1:1" },
            AbortOnConnectFail = false,
            BacklogPolicy = BacklogPolicy.FailFast,
        };
        await using var unreachable = await ConnectionMultiplexer.ConnectAsync(options);
        var store = new RedisInterviewRoomTicketStore(unreachable, NullLogger<RedisInterviewRoomTicketStore>.Instance);

        Assert.Null(await store.IssueAsync(Claims));
        Assert.Null(await store.ConsumeAsync("any-ticket"));
    }

    private IInterviewRoomTicketStore Store() => _factory.Services.GetRequiredService<IInterviewRoomTicketStore>();
}
