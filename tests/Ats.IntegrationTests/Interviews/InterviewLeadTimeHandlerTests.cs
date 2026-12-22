using Ats.IntegrationTests.Shared;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Modules.Interviews.Infrastructure;
using Ats.Shared.Contracts.Applications;
using Ats.Shared.Kernel;
using Microsoft.Extensions.Options;

namespace Ats.IntegrationTests.Interviews;

// The domain checks the lead again after the validator, so the handlers must pass the setting on.
[Collection("Integration")]
public sealed class InterviewLeadTimeHandlerTests
{
    private static readonly IOptions<InterviewSchedulingOptions> NoLead =
        Options.Create(new InterviewSchedulingOptions { MinimumLeadMinutes = 0 });

    private readonly PostgresContainerFixture _fixture;
    private readonly FixedTenant _tenant = new(Guid.NewGuid());
    private readonly FakeApplicationDirectory _applications;
    private readonly Guid _applicationId = Guid.NewGuid();

    public InterviewLeadTimeHandlerTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
        _applications = new FakeApplicationDirectory(new ApplicationForScheduling(
            _applicationId, IsActive: true, Guid.NewGuid(), "Staff Engineer",
            Guid.NewGuid(), Guid.NewGuid(), "invitee@acme.test", "Invi"));
    }

    [Fact]
    public async Task Schedule_should_book_a_slot_inside_the_default_lead_when_the_setting_lowers_it()
    {
        var result = await ScheduleAsync(DateTime.UtcNow.AddMinutes(1));

        Assert.True(result.IsSuccess);
    }

    [Fact]
    public async Task Reschedule_should_move_into_the_default_lead_when_the_setting_lowers_it()
    {
        var booked = await ScheduleAsync(DateTime.UtcNow.AddDays(2));

        await using var db = NewDb();
        var result = await new RescheduleInterviewHandler(
                db, _applications, new CapturingPublisher(), _tenant, NoLead, new RecordingRoomRecheck())
            .Handle(
                new RescheduleInterviewCommand(booked.Value, DateTime.UtcNow.AddMinutes(1), 30),
                CancellationToken.None);

        Assert.True(result.IsSuccess);
    }

    private async Task<Result<Guid>> ScheduleAsync(DateTime startUtc)
    {
        await using var db = NewDb();
        return await new ScheduleInterviewHandler(db, _applications, new CapturingPublisher(), _tenant, NoLead)
            .Handle(
                new ScheduleInterviewCommand(_applicationId, InterviewType.Technical, startUtc, 30, [Guid.NewGuid()], null),
                CancellationToken.None);
    }

    private InterviewsDbContext NewDb() =>
        new(PostgresContainerFixture.BuildInterviewsOptions(_fixture.ConnectionString, _tenant), _tenant);
}
