using Ats.IntegrationTests.Applications;
using Ats.IntegrationTests.Shared;
using Ats.Modules.Notifications.Infrastructure;
using Ats.Shared.Contracts.CandidateAccounts;
using Ats.Shared.Contracts.Notifications;
using Ats.Shared.Contracts.Tenants;
using Ats.Shared.Infrastructure;
using Ats.Shared.Kernel;
using MassTransit;
using MassTransit.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Ats.IntegrationTests.Notifications;

// In-memory bus, no containers. Uses the real text files, since a stub would pass whatever the JSON says.
public sealed class CandidateEmailTests
{
    private const string InterviewsUrl = "https://ats.example/candidate/interviews";
    private const string ApplicationsUrl = "https://ats.example/candidate/applications";
    private const string JobsUrl = "https://ats.example/";
    private const string RoomToken = "room-token-from-the-event";
    private static readonly Guid TenantId = Guid.NewGuid();
    private static readonly Guid ApplicationId = Guid.NewGuid();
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
                TenantId));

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
    public async Task phone_screen_email_should_say_that_the_interviewer_calls()
    {
        var body = await EmailBodyFor<InterviewScheduledEmailConsumer, InterviewScheduledIntegrationEvent>(
            Scheduled(roomToken: null));

        Assert.Contains("interviewer will call you", body);
        Assert.DoesNotContain("video call", body);
        Assert.Contains($"href=\"{InterviewsUrl}\"", body);
    }

    [Fact]
    public async Task interview_email_should_name_the_company()
    {
        var body = await EmailBodyFor<InterviewScheduledEmailConsumer, InterviewScheduledIntegrationEvent>(
            Scheduled(RoomToken));

        Assert.Contains("Acme & Co scheduled a technical interview", body);
    }

    [Fact]
    public async Task submitted_email_should_name_the_company_and_link_to_the_application()
    {
        var body = await EmailBodyFor<ApplicationSubmittedConsumer, ApplicationSubmittedIntegrationEvent>(
            new ApplicationSubmittedIntegrationEvent(
                ApplicationId, Guid.NewGuid(), "Backend Engineer", Guid.NewGuid(), "deniz@example.test", "Deniz",
                "Yurt", TenantId));

        Assert.Contains("reached the Acme & Co team", body);
        Assert.Contains($"href=\"{ApplicationsUrl}/{ApplicationId}\"", body);
    }

    [Theory]
    [InlineData("Screening", "Ön eleme")]
    [InlineData("Case study", "Case study")]
    public async Task stage_email_should_translate_the_stages_it_knows(string stageName, string shownName)
    {
        var body = await EmailBodyFor<ApplicationStageChangedEmailConsumer, ApplicationStageChangedIntegrationEvent>(
            new ApplicationStageChangedIntegrationEvent(
                ApplicationId, Guid.NewGuid(), "Backend Engineer", Guid.NewGuid(), Guid.NewGuid(),
                "deniz@example.test", "Deniz", Guid.NewGuid(), "Applied", Guid.NewGuid(), stageName, TenantId),
            SupportedLanguages.Turkish);

        Assert.Contains($"yeni bir aşamaya taşıdı: <strong>{shownName}</strong>", body);
    }

    [Fact]
    public async Task rejected_email_should_link_to_the_open_jobs()
    {
        var body = await EmailBodyFor<ApplicationRejectedConsumer, ApplicationRejectedIntegrationEvent>(
            new ApplicationRejectedIntegrationEvent(
                ApplicationId, Guid.NewGuid(), "Backend Engineer", Guid.NewGuid(), "deniz@example.test", "Deniz",
                TenantId));

        Assert.Contains("position at Acme & Co", body);
        Assert.Contains($"href=\"{JobsUrl}\"", body);
    }

    [Fact]
    public async Task hired_email_should_name_the_company_and_the_role()
    {
        var body = await EmailBodyFor<ApplicationHiredConsumer, ApplicationHiredIntegrationEvent>(
            new ApplicationHiredIntegrationEvent(
                ApplicationId, Guid.NewGuid(), "Backend Engineer", Guid.NewGuid(), "deniz@example.test", "Deniz",
                TenantId));

        Assert.Contains("Acme & Co decided to hire you for the <strong>Backend Engineer</strong> position", body);
    }

    [Fact]
    public async Task cancelled_email_should_name_the_company_and_link_to_the_application()
    {
        var body = await EmailBodyFor<InterviewCancelledEmailConsumer, InterviewCancelledIntegrationEvent>(
            new InterviewCancelledIntegrationEvent(
                Guid.NewGuid(), ApplicationId, Guid.NewGuid(), "Backend Engineer", Guid.NewGuid(), Guid.NewGuid(),
                "deniz@example.test", "Deniz", "Technical", ScheduledAt, "PositionClosed", TenantId));

        Assert.Contains("Acme & Co cancelled the technical interview", body);
        Assert.Contains($"href=\"{ApplicationsUrl}/{ApplicationId}\"", body);
    }

    [Fact]
    public async Task company_name_should_be_encoded()
    {
        var reader = new CandidateEmailContextReader(
            new CandidatesSpeaking(SupportedLanguages.English),
            new FakeTenantDirectory(new TenantSummary(TenantId, "<b>Acme</b>", "acme")));

        var context = await reader.GetAsync("deniz@example.test", TenantId, CancellationToken.None);

        Assert.Equal("&lt;b&gt;Acme&lt;/b&gt;", context.CompanyName);
    }

    private static void AssertLinksToMyInterviewsOnly(string body)
    {
        Assert.Contains($"href=\"{InterviewsUrl}\"", body);
        // A forwarded email must not carry the room address.
        Assert.DoesNotContain(RoomToken, body);
        Assert.DoesNotContain("interview-room", body);
    }

    private static InterviewScheduledIntegrationEvent Scheduled(string? roomToken) =>
        new(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "Backend Engineer", Guid.NewGuid(), Guid.NewGuid(),
            "deniz@example.test", "Deniz", roomToken is null ? "PhoneScreen" : "Technical", ScheduledAt, 60,
            roomToken, TenantId);

    private static InterviewReminderDueIntegrationEvent Reminder(string? roomToken, string kind) =>
        new(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "Backend Engineer", Guid.NewGuid(), Guid.NewGuid(),
            "deniz@example.test", "Deniz", "Technical", ScheduledAt, 60, roomToken, kind, TenantId);

    private static async Task<string> EmailBodyFor<TConsumer, TMessage>(
        TMessage message, string language = SupportedLanguages.English)
        where TConsumer : class, IConsumer<TMessage>
        where TMessage : class
    {
        var sender = new RecordingEmailSender();
        await using var provider = new ServiceCollection()
            .AddLogging()
            .AddSingleton<IEmailSender>(sender)
            .AddSingleton<IEmailTextProvider>(new JsonEmailTextProvider())
            .AddSingleton<ICandidateAccountReader>(new CandidatesSpeaking(language))
            .AddSingleton<ITenantDirectory>(new FakeTenantDirectory(new TenantSummary(TenantId, "Acme & Co", "acme")))
            .AddScoped<CandidateEmailContextReader>()
            .AddSingleton<IIdempotencyGuard>(new FirstTimeIdempotencyGuard())
            .AddSingleton(Options.Create(new CandidateEmailOptions
            {
                InterviewsUrl = InterviewsUrl,
                ApplicationsUrl = ApplicationsUrl,
                JobsUrl = JobsUrl
            }))
            .AddMassTransitTestHarness(bus => bus.AddConsumer<TConsumer>())
            .BuildServiceProvider(true);
        var harness = provider.GetRequiredService<ITestHarness>();
        await harness.Start();

        await harness.Bus.Publish(message);

        Assert.True(await harness.GetConsumerHarness<TConsumer>().Consumed.Any<TMessage>());
        Assert.False(await harness.Published.Any<Fault<TMessage>>());
        return Assert.Single(sender.Sent).Body;
    }

    private sealed class CandidatesSpeaking(string language) : ICandidateAccountReader
    {
        public Task<CandidateAccountSummary?> GetByIdAsync(Guid id, CancellationToken ct = default) =>
            Task.FromResult<CandidateAccountSummary?>(null);

        public Task<string> GetPreferredLanguageByEmailAsync(string email, CancellationToken ct = default) =>
            Task.FromResult(language);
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
