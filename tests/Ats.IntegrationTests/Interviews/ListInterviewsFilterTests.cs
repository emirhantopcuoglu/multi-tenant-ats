using Ats.IntegrationTests.Shared;
using Ats.Modules.Interviews.Application;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Modules.Interviews.Infrastructure;

namespace Ats.IntegrationTests.Interviews;

// Integration, not unit: the buckets use start + duration, which must translate to SQL. Otherwise EF
// would evaluate it in memory and a unit test would still pass.
[Collection("Integration")]
public sealed class ListInterviewsFilterTests
{
    private readonly PostgresContainerFixture _fixture;

    public ListInterviewsFilterTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_separate_elapsed_interviews_from_upcoming_ones()
    {
        // Arrange: one interview ahead and one that has ended, both stored as Scheduled.
        var tenant = new FixedTenant(Guid.NewGuid());
        var upcoming = DateTime.UtcNow.AddDays(2);
        var elapsed = DateTime.UtcNow.AddHours(-3);

        await using (var db = NewDb(tenant))
        {
            db.Interviews.Add(NewInterview(upcoming));
            db.Interviews.Add(NewInterview(elapsed));
            await db.SaveChangesAsync();
        }

        // Act + Assert
        var awaiting = await ListAsync(tenant, InterviewListFilter.AwaitingOutcome);
        var ahead = await ListAsync(tenant, InterviewListFilter.Upcoming);

        Assert.Equal(elapsed, Assert.Single(awaiting.Items).ScheduledAtUtc, TimeSpan.FromSeconds(1));
        Assert.Equal(upcoming, Assert.Single(ahead.Items).ScheduledAtUtc, TimeSpan.FromSeconds(1));
    }

    [Fact]
    public async Task should_flag_an_elapsed_interview_as_awaiting_an_outcome()
    {
        var tenant = new FixedTenant(Guid.NewGuid());

        await using (var db = NewDb(tenant))
        {
            db.Interviews.Add(NewInterview(DateTime.UtcNow.AddHours(-3)));
            db.Interviews.Add(NewInterview(DateTime.UtcNow.AddDays(2)));
            await db.SaveChangesAsync();
        }

        var all = await ListAsync(tenant, filter: null);

        Assert.Equal(2, all.Items.Count);
        // Both rows still read Scheduled; only the derived flag tells them apart.
        Assert.All(all.Items, item => Assert.Equal(nameof(InterviewStatus.Scheduled), item.Status));
        Assert.Single(all.Items, item => item.IsAwaitingOutcome);
    }

    [Fact]
    public async Task should_not_treat_an_interview_still_in_progress_as_awaiting_an_outcome()
    {
        // Started 10 minutes ago, runs for 60: it is underway, not unresolved. This is the case the
        // end-time arithmetic exists for, comparing against the start time alone would get it wrong.
        var tenant = new FixedTenant(Guid.NewGuid());

        await using (var db = NewDb(tenant))
        {
            db.Interviews.Add(NewInterview(DateTime.UtcNow.AddMinutes(-10)));
            await db.SaveChangesAsync();
        }

        var awaiting = await ListAsync(tenant, InterviewListFilter.AwaitingOutcome);
        var ahead = await ListAsync(tenant, InterviewListFilter.Upcoming);

        Assert.Empty(awaiting.Items);
        Assert.Single(ahead.Items);
    }

    [Fact]
    public async Task should_exclude_interviews_that_already_have_an_outcome()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var slot = DateTime.UtcNow.AddHours(-3);

        await using (var db = NewDb(tenant))
        {
            var completed = NewInterview(slot);
            completed.Complete(slot.AddMinutes(1));
            db.Interviews.Add(completed);

            var cancelled = NewInterview(slot);
            cancelled.Cancel(InterviewCancellationReason.Other, null, slot.AddDays(-1));
            db.Interviews.Add(cancelled);

            await db.SaveChangesAsync();
        }

        Assert.Empty((await ListAsync(tenant, InterviewListFilter.AwaitingOutcome)).Items);
        Assert.Single((await ListAsync(tenant, InterviewListFilter.Completed)).Items);
        Assert.Single((await ListAsync(tenant, InterviewListFilter.Cancelled)).Items);
    }

    [Fact]
    public async Task should_leave_a_cancelled_interview_out_of_upcoming_even_before_its_slot()
    {
        // Arrange: the candidate withdrew, so one interview is cancelled while its slot is still ahead.
        var tenant = new FixedTenant(Guid.NewGuid());
        var slot = DateTime.UtcNow.AddDays(2);

        await using (var db = NewDb(tenant))
        {
            db.Interviews.Add(NewInterview(slot));

            var cancelled = NewInterview(slot);
            cancelled.Cancel(InterviewCancellationReason.CandidateWithdrew, null, DateTime.UtcNow);
            db.Interviews.Add(cancelled);

            await db.SaveChangesAsync();
        }

        // Act
        var ahead = await ListAsync(tenant, InterviewListFilter.Upcoming);

        // Assert
        Assert.Equal(nameof(InterviewStatus.Scheduled), Assert.Single(ahead.Items).Status);
    }

    private async Task<PagedResult<InterviewListItemDto>> ListAsync(
        FixedTenant tenant, InterviewListFilter? filter)
    {
        await using var db = NewDb(tenant);
        var handler = new ListInterviewsHandler(db, new FakeApplicationDirectory(null));
        var result = await handler.Handle(
            new ListInterviewsQuery(Filter: filter), CancellationToken.None);
        return result.Value;
    }

    // Booked a day before its slot, so a deliberately-past scheduled time still satisfies the
    // minimum-lead-time rule that applies at booking.
    private static Interview NewInterview(DateTime scheduledAtUtc) =>
        Interview.Schedule(
            applicationId: Guid.NewGuid(), type: InterviewType.Technical,
            scheduledAtUtc: scheduledAtUtc, durationMinutes: 60,
            interviewerUserIds: new[] { Guid.NewGuid() },
            nowUtc: scheduledAtUtc.AddDays(-1));

    private InterviewsDbContext NewDb(FixedTenant tenant) =>
        new(PostgresContainerFixture.BuildInterviewsOptions(_fixture.ConnectionString, tenant), tenant);
}
