using Ats.IntegrationTests.Shared;
using Ats.Modules.Interviews.Application;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Shared.Kernel;

namespace Ats.IntegrationTests.Interviews;

[Collection("Integration")]
public sealed class JoinInterviewRoomTests
{
    private readonly PostgresContainerFixture _fixture;
    private readonly FixedTenant _tenant = new(Guid.NewGuid());

    public JoinInterviewRoomTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_allow_the_owning_candidate_when_the_room_is_open()
    {
        var candidateAccountId = Guid.NewGuid();
        // Inside the 10-minute lead window: RoomOpensAtUtc = now - 5 min, already open.
        var (interview, applications) = await SeedAsync(
            DateTime.UtcNow.AddMinutes(5), candidateAccountId: candidateAccountId);

        var result = await JoinAsync(applications, interview, InterviewRoomSetup.Candidate(candidateAccountId));

        Assert.True(result.IsSuccess);
        Assert.Equal("Open", result.Value.State);
    }

    [Fact]
    public async Task should_refuse_a_different_candidate()
    {
        var (interview, applications) = await SeedAsync(
            DateTime.UtcNow.AddMinutes(5), candidateAccountId: Guid.NewGuid());

        var result = await JoinAsync(applications, interview, InterviewRoomSetup.Candidate(Guid.NewGuid()));

        Assert.False(result.IsSuccess);
        Assert.Equal(InterviewErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task should_refuse_a_candidate_whose_account_is_frozen()
    {
        var candidateAccountId = Guid.NewGuid();
        var (interview, applications) = await SeedAsync(
            DateTime.UtcNow.AddMinutes(5), candidateAccountId: candidateAccountId);

        var result = await JoinAsync(
            applications, interview, InterviewRoomSetup.Candidate(candidateAccountId), isCallerActive: false);

        Assert.False(result.IsSuccess);
        Assert.Equal(InterviewErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task should_allow_an_assigned_interviewer_from_the_right_tenant()
    {
        var interviewerId = Guid.NewGuid();
        var (interview, applications) = await SeedAsync(
            DateTime.UtcNow.AddMinutes(5), interviewerUserIds: [interviewerId]);

        var result = await JoinAsync(
            applications, interview, InterviewRoomSetup.CompanyUser(interviewerId, _tenant.TenantId));

        Assert.True(result.IsSuccess);
    }

    [Fact]
    public async Task should_refuse_an_interviewer_who_has_been_deactivated()
    {
        var interviewerId = Guid.NewGuid();
        var (interview, applications) = await SeedAsync(
            DateTime.UtcNow.AddMinutes(5), interviewerUserIds: [interviewerId]);

        var result = await JoinAsync(
            applications, interview, InterviewRoomSetup.CompanyUser(interviewerId, _tenant.TenantId),
            isCallerActive: false);

        Assert.False(result.IsSuccess);
        Assert.Equal(InterviewErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task should_refuse_a_company_user_who_is_not_on_the_panel()
    {
        // Managers in the tenant can see the interview but not join the room; only panel members can.
        var (interview, applications) = await SeedAsync(
            DateTime.UtcNow.AddMinutes(5), interviewerUserIds: [Guid.NewGuid()]);

        var result = await JoinAsync(
            applications, interview, InterviewRoomSetup.CompanyUser(Guid.NewGuid(), _tenant.TenantId));

        Assert.False(result.IsSuccess);
        Assert.Equal(InterviewErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task should_refuse_a_company_user_from_a_different_tenant()
    {
        var interviewerId = Guid.NewGuid();
        var (interview, applications) = await SeedAsync(
            DateTime.UtcNow.AddMinutes(5), interviewerUserIds: [interviewerId]);

        var result = await JoinAsync(
            applications, interview, InterviewRoomSetup.CompanyUser(interviewerId, Guid.NewGuid()));

        Assert.False(result.IsSuccess);
    }

    [Fact]
    public async Task should_report_too_early_before_the_lead_window()
    {
        var candidateAccountId = Guid.NewGuid();
        var (interview, applications) = await SeedAsync(
            DateTime.UtcNow.AddDays(1), candidateAccountId: candidateAccountId);

        var result = await JoinAsync(applications, interview, InterviewRoomSetup.Candidate(candidateAccountId));

        Assert.True(result.IsSuccess);
        Assert.Equal("TooEarly", result.Value.State);
    }

    [Fact]
    public async Task should_report_unavailable_for_a_cancelled_interview()
    {
        var candidateAccountId = Guid.NewGuid();
        var (interview, applications) = await SeedAsync(
            DateTime.UtcNow.AddMinutes(5), candidateAccountId: candidateAccountId);

        await using (var db = InterviewRoomSetup.NewDb(_fixture, _tenant))
        {
            var tracked = await db.Interviews.FindAsync(interview.Id);
            tracked!.Cancel(InterviewCancellationReason.Other, null, tracked.ScheduledAtUtc.AddMinutes(-1));
            await db.SaveChangesAsync();
        }

        var result = await JoinAsync(applications, interview, InterviewRoomSetup.Candidate(candidateAccountId));

        Assert.True(result.IsSuccess);
        Assert.Equal("Unavailable", result.Value.State);
    }

    [Fact]
    public async Task should_not_find_a_deleted_interview()
    {
        var candidateAccountId = Guid.NewGuid();
        var (interview, applications) = await SeedAsync(
            DateTime.UtcNow.AddMinutes(5), candidateAccountId: candidateAccountId);

        // The audit interceptor turns the remove into a soft delete; the row and its token stay.
        await using (var db = InterviewRoomSetup.NewDb(_fixture, _tenant))
        {
            db.Interviews.Remove((await db.Interviews.FindAsync(interview.Id))!);
            await db.SaveChangesAsync();
        }

        var result = await JoinAsync(applications, interview, InterviewRoomSetup.Candidate(candidateAccountId));

        Assert.False(result.IsSuccess);
        Assert.Equal(InterviewErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task should_refuse_an_unknown_room_token()
    {
        await using var db = InterviewRoomSetup.NewDb(_fixture, _tenant);
        var caller = InterviewRoomSetup.Candidate(Guid.NewGuid());
        var loader = InterviewRoomSetup.NewLoader(db, new FakeApplicationDirectory(null), caller);

        var result = await new JoinInterviewRoomHandler(loader).Handle(
            new JoinInterviewRoomQuery("does-not-exist", caller), CancellationToken.None);

        Assert.False(result.IsSuccess);
        Assert.Equal(InterviewErrors.NotFound.Code, result.Error.Code);
    }

    private async Task<(Interview Interview, FakeApplicationDirectory Applications)> SeedAsync(
        DateTime scheduledAtUtc, Guid? candidateAccountId = null, IReadOnlyCollection<Guid>? interviewerUserIds = null)
    {
        await using var db = InterviewRoomSetup.NewDb(_fixture, _tenant);
        return await InterviewRoomSetup.SeedAsync(db, scheduledAtUtc, candidateAccountId, interviewerUserIds);
    }

    private async Task<Result<InterviewRoomDto>> JoinAsync(
        FakeApplicationDirectory applications, Interview interview, InterviewRoomCaller caller,
        bool isCallerActive = true)
    {
        await using var db = InterviewRoomSetup.NewDb(_fixture, _tenant);
        var loader = InterviewRoomSetup.NewLoader(db, applications, caller, isCallerActive);
        return await new JoinInterviewRoomHandler(loader).Handle(
            new JoinInterviewRoomQuery(interview.RoomToken!, caller), CancellationToken.None);
    }
}
