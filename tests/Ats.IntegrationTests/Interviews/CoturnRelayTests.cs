using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Infrastructure;
using Microsoft.Extensions.Options;

namespace Ats.IntegrationTests.Interviews;

// The relay rules live in coturn's config, so only a real coturn can show they hold.
public sealed class CoturnRelayTests : IClassFixture<CoturnContainerFixture>
{
    private const string OtherSecret = "a-different-secret-that-is-just-as-long-0123";

    // Chrome took 21 addresses for one person in a full room, and twice that while every path was replaced.
    // One client would need ten seconds for them, so several ask side by side.
    private const int ClientsSideBySide = 7;
    private const string AddressesPerClient = "6";

    private readonly CoturnContainerFixture _coturn;

    public CoturnRelayTests(CoturnContainerFixture coturn)
    {
        _coturn = coturn;
    }

    [Fact]
    public async Task a_credential_from_the_api_should_relay_between_two_participants()
    {
        var relay = Issue(CoturnContainerFixture.Secret, DateTime.UtcNow.AddHours(1));

        var output = await _coturn.RunClientAsync(relay, "-y");

        Assert.Matches("tot_recv_msgs=[1-9]", output);
    }

    [Fact]
    public async Task one_person_should_get_enough_addresses_for_a_full_room()
    {
        var relay = Issue(CoturnContainerFixture.Secret, DateTime.UtcNow.AddHours(1));

        var outputs = await Task.WhenAll(
            Enumerable.Range(0, ClientsSideBySide).Select(_ => _coturn.RunClientAsync(relay, "-y", "-m", AddressesPerClient)));

        Assert.All(outputs, output =>
        {
            Assert.DoesNotContain("error 486", output); // The quota is used up.
            Assert.Matches("tot_recv_msgs=[1-9]", output);
        });
    }

    [Fact]
    public async Task a_credential_signed_with_another_secret_should_be_refused()
    {
        var relay = Issue(OtherSecret, DateTime.UtcNow.AddHours(1));

        await _coturn.RunClientAsync(relay, "-y");

        var refusal = $"credentials of user <{relay.Username}> are wrong";
        Assert.Contains(refusal, await _coturn.WaitForLogAsync(refusal));
    }

    [Fact]
    public async Task an_expired_credential_should_be_refused()
    {
        var relay = Issue(CoturnContainerFixture.Secret, DateTime.UtcNow.AddMinutes(-1));

        await _coturn.RunClientAsync(relay, "-y");

        var refusal = $"credentials of user <{relay.Username}> have expired";
        Assert.Contains(refusal, await _coturn.WaitForLogAsync(refusal));
    }

    // Its own loopback, private networks, the cloud metadata service, a public address and multicast.
    [Theory]
    [InlineData("127.0.0.1")]
    [InlineData("10.0.0.1")]
    [InlineData("172.17.0.1")]
    [InlineData("192.168.1.1")]
    [InlineData("100.64.0.1")]
    [InlineData("169.254.169.254")]
    [InlineData("203.0.113.10")]
    [InlineData("224.0.0.1")]
    public async Task the_relay_should_refuse_every_peer_but_itself(string peer)
    {
        var relay = Issue(CoturnContainerFixture.Secret, DateTime.UtcNow.AddHours(1));

        var output = await _coturn.RunClientAsync(relay, "-e", peer);

        Assert.Contains("error 403", output);
    }

    // 440 while the relay has no IPv6 address, 403 from the deny rule if it ever gets one.
    [Theory]
    [InlineData("::1")]
    [InlineData("::ffff:127.0.0.1")]
    [InlineData("fd00::1")]
    public async Task the_relay_should_refuse_ipv6_peers(string peer)
    {
        var relay = Issue(CoturnContainerFixture.Secret, DateTime.UtcNow.AddHours(1));

        var output = await _coturn.RunClientAsync(relay, "-e", peer);

        Assert.Matches("error (403|440)", output);
    }

    private static InterviewRoomRelayCredential Issue(string secret, DateTime expiresAtUtc) =>
        new CoturnRelayCredentials(Options.Create(new TurnOptions { Secret = secret, Urls = ["turn:turn.test:3478"] }))
            .Issue(Guid.NewGuid(), expiresAtUtc);
}
