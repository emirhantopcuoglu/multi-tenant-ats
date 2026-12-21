using Ats.IntegrationTests.Shared;
using Ats.Modules.Interviews.Application;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Modules.Interviews.Infrastructure;
using Ats.Shared.Contracts.Interviews;
using Ats.Shared.Kernel;

namespace Ats.IntegrationTests.Interviews;

// The pages count down to these times, so every read that feeds a join button must carry them.
[Collection("Integration")]
public sealed class InterviewRoomWindowTests
{
    // Whole minutes, so the values survive Postgres' microsecond precision unchanged.
    private static readonly DateTime StartsAt = DateTime.UtcNow.Date.AddDays(3).AddHours(10);
    private static readonly DateTime OpensAt = StartsAt.AddMinutes(-10);
    private static readonly DateTime ClosesAt = StartsAt.AddMinutes(60 + 15);

    private readonly PostgresContainerFixture _fixture;

    public InterviewRoomWindowTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task interviewer_list_and_detail_should_carry_the_room_window()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var interview = await SaveAsync(tenant, InterviewType.Technical);

        var listed = Assert.Single((await ListAsync(tenant)).Items).Room;
        var detail = (await DetailAsync(tenant, interview.Id)).Room;

        Assert.Equal(new InterviewRoomWindowDto(interview.RoomToken!, OpensAt, ClosesAt), listed);
        Assert.Equal(new InterviewRoomWindowDto(interview.RoomToken!, OpensAt, ClosesAt), detail);
    }

    [Fact]
    public async Task candidate_directory_should_carry_the_room_window()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var interview = await SaveAsync(tenant, InterviewType.Technical);

        await using var db = NewDb(tenant);
        var single = await new InterviewDirectory(db).GetForApplicationAsync(
            tenant.TenantId!.Value, interview.ApplicationId);
        var batched = await new InterviewDirectory(db).GetForApplicationsAsync([interview.ApplicationId]);

        var expected = new CandidateInterviewRoomWindow(interview.RoomToken!, OpensAt, ClosesAt);
        Assert.Equal(expected, Assert.Single(single).Room);
        Assert.Equal(expected, Assert.Single(batched).Room);
    }

    [Fact]
    public async Task a_phone_screen_should_have_no_room()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var interview = await SaveAsync(tenant, InterviewType.PhoneScreen);

        await using var db = NewDb(tenant);
        var candidateView = await new InterviewDirectory(db).GetForApplicationsAsync([interview.ApplicationId]);

        Assert.Null(Assert.Single((await ListAsync(tenant)).Items).Room);
        Assert.Null((await DetailAsync(tenant, interview.Id)).Room);
        Assert.Null(Assert.Single(candidateView).Room);
    }

    private async Task<Interview> SaveAsync(FixedTenant tenant, InterviewType type)
    {
        var interview = Interview.Schedule(
            applicationId: Guid.NewGuid(), type: type, scheduledAtUtc: StartsAt, durationMinutes: 60,
            interviewerUserIds: [Guid.NewGuid()], nowUtc: DateTime.UtcNow);
        await using var db = NewDb(tenant);
        db.Interviews.Add(interview);
        await db.SaveChangesAsync();
        return interview;
    }

    private async Task<PagedResult<InterviewListItemDto>> ListAsync(FixedTenant tenant)
    {
        await using var db = NewDb(tenant);
        var result = await new ListInterviewsHandler(db, new FakeApplicationDirectory(null))
            .Handle(new ListInterviewsQuery(), CancellationToken.None);
        return result.Value;
    }

    private async Task<InterviewDetailDto> DetailAsync(FixedTenant tenant, Guid interviewId)
    {
        await using var db = NewDb(tenant);
        var result = await new GetInterviewByIdHandler(db)
            .Handle(new GetInterviewByIdQuery(interviewId), CancellationToken.None);
        return result.Value;
    }

    private InterviewsDbContext NewDb(FixedTenant tenant) =>
        new(PostgresContainerFixture.BuildInterviewsOptions(_fixture.ConnectionString, tenant), tenant);
}
