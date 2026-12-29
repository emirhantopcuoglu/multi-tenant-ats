using Ats.Modules.Interviews.Application.Interviews;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;

namespace Ats.IntegrationTests.Interviews;

// coturn as docker-compose runs it: the same image, config and start script.
public sealed class CoturnContainerFixture : IAsyncLifetime
{
    public const string Secret = "integration-tests-only-turn-secret-0123456789";

    private const string Image =
        "coturn/coturn:4.19.2-alpine@sha256:974824bdefa8759b7aa4508daf5066fdd9f5411e925055b6132fb2904aecca01";
    private const string ConfigDirectory = "/etc/coturn";
    private const int MetricsPort = 9641;
    private const string MessagesPerRun = "3";
    // A refused credential makes the client retry until it is stopped.
    private const string ClientTimeoutSeconds = "3";
    // Clients that do get through can need longer than that on a busy machine.
    private const string RelayTimeoutSeconds = "15";
    private static readonly TimeSpan LogWait = TimeSpan.FromSeconds(5);
    private static readonly TimeSpan LogPollInterval = TimeSpan.FromMilliseconds(200);

    private readonly IContainer _container = new ContainerBuilder(Image)
        .WithResourceMapping(ConfigFile("turnserver.conf"), FilePath.Of($"{ConfigDirectory}/turnserver.conf"))
        .WithResourceMapping(ConfigFile("start.sh"), FilePath.Of($"{ConfigDirectory}/start.sh"))
        .WithEntrypoint("/bin/sh", $"{ConfigDirectory}/start.sh")
        .WithEnvironment("TURN_SECRET", Secret)
        .WithEnvironment("TURN_REALM", "ats.test")
        .WithPortBinding(MetricsPort, assignRandomHostPort: true)
        .WithWaitStrategy(Wait.ForUnixContainer()
            .UntilHttpRequestIsSucceeded(request => request.ForPort(MetricsPort).ForPath("/metrics")))
        .Build();

    private string _address = string.Empty;

    public async Task InitializeAsync()
    {
        await _container.StartAsync();
        // start.sh binds the relay to this address only.
        _address = (await _container.ExecAsync(["hostname", "-i"])).Stdout.Trim();
    }

    public Task DisposeAsync() => _container.DisposeAsync().AsTask();

    // coturn's own test client, run next to the relay.
    public Task<string> RunClientAsync(InterviewRoomRelayCredential relay, params string[] options) =>
        RunClientAsync(ClientTimeoutSeconds, relay, options);

    public Task<string> RelayMessagesAsync(InterviewRoomRelayCredential relay, params string[] options) =>
        RunClientAsync(RelayTimeoutSeconds, relay, ["-y", .. options]);

    // Docker has a log line a moment after coturn writes it.
    public async Task<string> WaitForLogAsync(string text)
    {
        var deadline = DateTime.UtcNow + LogWait;
        while (true)
        {
            var (logs, _) = await _container.GetLogsAsync(timestampsEnabled: false);
            if (logs.Contains(text, StringComparison.Ordinal) || DateTime.UtcNow >= deadline)
            {
                return logs;
            }

            await Task.Delay(LogPollInterval);
        }
    }

    private async Task<string> RunClientAsync(
        string timeoutSeconds, InterviewRoomRelayCredential relay, string[] options)
    {
        string[] command =
        [
            "timeout", timeoutSeconds, "turnutils_uclient", "-c", "-n", MessagesPerRun,
            "-u", relay.Username, "-w", relay.Credential, .. options, _address
        ];
        var result = await _container.ExecAsync(command);
        return result.Stdout + result.Stderr;
    }

    private static FilePath ConfigFile(string name) =>
        FilePath.Of(Path.Combine(AppContext.BaseDirectory, "coturn", name));
}
