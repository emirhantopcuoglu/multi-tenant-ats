using System.Text.Json;
using Ats.Shared.Infrastructure;
using Ats.Shared.Kernel;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Ats.IntegrationTests.Shared;

// Against a real SMTP server, Mailpit as in docker-compose, so a MailKit upgrade that changes sending fails here.
public sealed class MailKitEmailSenderTests : IAsyncLifetime
{
    private const int SmtpPort = 1025;
    private const int ApiPort = 8025;

    private readonly IContainer _mailpit = new ContainerBuilder("axllent/mailpit:v1.34.0")
        .WithPortBinding(SmtpPort, assignRandomHostPort: true)
        .WithPortBinding(ApiPort, assignRandomHostPort: true)
        .WithWaitStrategy(Wait.ForUnixContainer()
            .UntilHttpRequestIsSucceeded(request => request.ForPort(ApiPort).ForPath("/readyz")))
        .Build();

    public Task InitializeAsync() => _mailpit.StartAsync();

    public Task DisposeAsync() => _mailpit.DisposeAsync().AsTask();

    [Fact]
    public async Task a_mail_should_reach_the_smtp_server_with_its_recipient_and_body()
    {
        var sender = new MailKitEmailSender(
            Options.Create(new EmailOptions
            {
                Host = _mailpit.Hostname,
                Port = _mailpit.GetMappedPublicPort(SmtpPort),
                FromAddress = "noreply@ats.test"
            }),
            new JsonEmailTextProvider(),
            NullLogger<MailKitEmailSender>.Instance);

        await sender.SendAsync(
            "deniz.aksoy@example.test", new EmailMessage("Your application arrived", "<p>Hello Deniz</p>", "en"));

        using var http = new HttpClient
        {
            BaseAddress = new Uri($"http://{_mailpit.Hostname}:{_mailpit.GetMappedPublicPort(ApiPort)}")
        };
        using var list = JsonDocument.Parse(await http.GetStringAsync("/api/v1/messages"));
        var summary = Assert.Single(list.RootElement.GetProperty("messages").EnumerateArray());
        var to = Assert.Single(summary.GetProperty("To").EnumerateArray());
        Assert.Equal("deniz.aksoy@example.test", to.GetProperty("Address").GetString());
        using var message = JsonDocument.Parse(
            await http.GetStringAsync($"/api/v1/message/{summary.GetProperty("ID").GetString()}"));
        Assert.Contains("Hello Deniz", message.RootElement.GetProperty("HTML").GetString());
    }
}
