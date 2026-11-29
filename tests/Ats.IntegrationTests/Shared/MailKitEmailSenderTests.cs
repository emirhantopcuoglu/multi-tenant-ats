using System.Text.Json;
using Ats.Shared.Infrastructure;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Ats.IntegrationTests.Shared;

// Against a real SMTP server, MailHog as in docker-compose, so a MailKit upgrade that changes sending fails here.
public sealed class MailKitEmailSenderTests : IAsyncLifetime
{
    private const int SmtpPort = 1025;
    private const int ApiPort = 8025;

    private readonly IContainer _mailHog = new ContainerBuilder("mailhog/mailhog:v1.0.1")
        .WithPortBinding(SmtpPort, assignRandomHostPort: true)
        .WithPortBinding(ApiPort, assignRandomHostPort: true)
        .WithWaitStrategy(Wait.ForUnixContainer()
            .UntilHttpRequestIsSucceeded(request => request.ForPort(ApiPort).ForPath("/api/v2/messages")))
        .Build();

    public Task InitializeAsync() => _mailHog.StartAsync();

    public Task DisposeAsync() => _mailHog.DisposeAsync().AsTask();

    [Fact]
    public async Task a_mail_should_reach_the_smtp_server_with_its_recipient_and_body()
    {
        var sender = new MailKitEmailSender(
            Options.Create(new EmailOptions
            {
                Host = _mailHog.Hostname,
                Port = _mailHog.GetMappedPublicPort(SmtpPort),
                FromAddress = "noreply@ats.test"
            }),
            NullLogger<MailKitEmailSender>.Instance);

        await sender.SendAsync("deniz.aksoy@example.test", "Your application arrived", "<p>Hello Deniz</p>");

        using var http = new HttpClient();
        var json = await http.GetStringAsync(
            $"http://{_mailHog.Hostname}:{_mailHog.GetMappedPublicPort(ApiPort)}/api/v2/messages");
        using var messages = JsonDocument.Parse(json);
        var message = Assert.Single(messages.RootElement.GetProperty("items").EnumerateArray());
        var to = Assert.Single(message.GetProperty("To").EnumerateArray());
        Assert.Equal("deniz.aksoy", to.GetProperty("Mailbox").GetString());
        Assert.Equal("example.test", to.GetProperty("Domain").GetString());
        Assert.Contains("Hello Deniz", message.GetProperty("Content").GetProperty("Body").GetString());
    }
}
