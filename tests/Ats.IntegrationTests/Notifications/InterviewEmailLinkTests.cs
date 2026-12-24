using Ats.IntegrationTests.Shared;
using Ats.Modules.Notifications.Infrastructure;
using Ats.Shared.Contracts.CandidateAccounts;
using Ats.Shared.Contracts.Notifications;
using Ats.Shared.Infrastructure;
using Ats.Shared.Kernel;
using MassTransit;
using MassTransit.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Ats.IntegrationTests.Notifications;

// In-memory bus, no containers. Uses the real text files, since a stub would pass whatever the JSON says.
public sealed class InterviewEmailLinkTests
{
    private const string CandidateInterviewsUrl = "https://ats.example/candidate/interviews";
    private const string RoomToken = "room-token-from-the-event";
    private static readonly DateTime ScheduledAt = new(2026, 12, 22, 10, 0, 0, DateTimeKind.Utc);

    [Fact]
    public async Task scheduled_email_should_link_to_my_interviews_and_not_to_the_room()
    {
        var body = await EmailBodyFor<InterviewScheduledEmailConsumer, InterviewScheduledIntegrationEvent>(
            Scheduled(RoomToken));

        AssertLinksToMyInterviewsOnly(body);
    }

    [Fact]
    public async Task rescheduled_email_should_link_to_my_interviews_and_not_to_the_room()
    {
        var body = await EmailBodyFor<InterviewRescheduledEmailConsumer, InterviewRescheduledIntegrationEvent>(
            new InterviewRescheduledIntegrationEvent(
                Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "Backend Engineer", Guid.NewGuid(), Guid.NewGuid(),
                "deniz@example.test", "Deniz", "Technical", ScheduledAt.AddDays(-1), ScheduledAt, 60, RoomToken,
                Guid.NewGuid()));

        AssertLinksToMyInterviewsOnly(body);
    }

    [Theory]
    [InlineData(InterviewReminderKinds.DayBefore)]
    [InlineData(InterviewReminderKinds.StartingSoon)]
    public async Task reminder_email_should_link_to_my_interviews_and_not_to_the_room(string kind)
    {
        var body = await EmailBodyFor<InterviewReminderEmailConsumer, InterviewReminderDueIntegrationEvent>(
            Reminder(RoomToken, kind));

        AssertLinksToMyInterviewsOnly(body);
    }

    [Fact]
    public async Task starting_soon_reminder_should_say_the_room_is_open()
    {
        var body = await EmailBodyFor<InterviewReminderEmailConsumer, InterviewReminderDueIntegrationEvent>(
            Reminder(RoomToken, InterviewReminderKinds.StartingSoon));

        Assert.Contains("room is open", body);
    }

    [Fact]
    public async Task phone_screen_email_should_get_the_phone_line_and_no_link()
    {
        var body = await EmailBodyFor<InterviewScheduledEmailConsumer, InterviewScheduledIntegrationEvent>(
            Scheduled(roomToken: null));

        Assert.Contains("phone interview", body);
        Assert.DoesNotContain(CandidateInterviewsUrl, body);
    }

    private static void AssertLinksToMyInterviewsOnly(string body)
    {
        Assert.Contains($"href=\"{CandidateInterviewsUrl}\"", body);
        // A forwarded email must not carry the room address.
        Assert.DoesNotContain(RoomToken, body);
        Assert.DoesNotContain("interview-room", body);
    }

    private static InterviewScheduledIntegrationEvent Scheduled(string? roomToken) =>
        new(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "Backend Engineer", Guid.NewGuid(), Guid.NewGuid(),
            "deniz@example.test", "Deniz", roomToken is null ? "PhoneScreen" : "Technical", ScheduledAt, 60,
            roomToken, Guid.NewGuid());

    private static InterviewReminderDueIntegrationEvent Reminder(string? roomToken, string kind) =>
        new(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "Backend Engineer", Guid.NewGuid(), Guid.NewGuid(),
            "deniz@example.test", "Deniz", "Technical", ScheduledAt, 60, roomToken, kind, Guid.NewGuid());

    private static async Task<string> EmailBodyFor<TConsumer, TMessage>(TMessage message)
        where TConsumer : class, IConsumer<TMessage>
        where TMessage : class
    {
        var sender = new RecordingEmailSender();
        await using var provider = new ServiceCollection()
            .AddLogging()
            .AddSingleton<IEmailSender>(sender)
            .AddSingleton<IEmailTextProvider>(new JsonEmailTextProvider())
            .AddSingleton<ICandidateAccountReader>(new EnglishSpeakingCandidates())
            .AddSingleton<IIdempotencyGuard>(new FirstTimeIdempotencyGuard())
            .AddSingleton(Options.Create(new InterviewEmailOptions { CandidateInterviewsUrl = CandidateInterviewsUrl }))
            .AddMassTransitTestHarness(bus => bus.AddConsumer<TConsumer>())
            .BuildServiceProvider(true);
        var harness = provider.GetRequiredService<ITestHarness>();
        await harness.Start();

        await harness.Bus.Publish(message);

        Assert.True(await harness.GetConsumerHarness<TConsumer>().Consumed.Any<TMessage>());
        Assert.False(await harness.Published.Any<Fault<TMessage>>());
        return Assert.Single(sender.Sent).Body;
    }

    private sealed class EnglishSpeakingCandidates : ICandidateAccountReader
    {
        public Task<CandidateAccountSummary?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
            Task.FromResult<CandidateAccountSummary?>(null);

        public Task<string> GetPreferredLanguageByEmailAsync(string email, CancellationToken ct = default) =>
            Task.FromResult(SupportedLanguages.English);
    }

    private sealed class FirstTimeIdempotencyGuard : IIdempotencyGuard
    {
        public async Task<bool> ProcessOnceAsync(string key, Func<Task> operation)
        {
            await operation();
            return true;
        }
    }
}
