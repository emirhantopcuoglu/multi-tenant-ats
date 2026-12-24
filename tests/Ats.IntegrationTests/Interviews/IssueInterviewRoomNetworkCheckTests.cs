using Ats.IntegrationTests.Shared;
using Ats.Modules.Interviews.Application;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Shared.Kernel;

namespace Ats.IntegrationTests.Interviews;

[Collection("Integration")]
public sealed class IssueInterviewRoomNetworkCheckTests
{
    private readonly PostgresContainerFixture _fixture;
    private readonly FixedTenant _tenant = new(Guid.NewGuid());
    private readonly Guid _candidateAccountId = Guid.NewGuid();
    private readonly RecordingRelayCredentials _relay = new();

    public IssueInterviewRoomNetworkCheckTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_issue_a_one_minute_credential_before_the_room_opens()
    {
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddDays(1));
        var candidate = InterviewRoomSetup.Candidate(_candidateAccountId);
        var before = DateTime.UtcNow;

        var result = await IssueAsync(applications, interview, candidate);

        Assert.True(result.IsSuccess);
        var issued = Assert.Single(_relay.Issued);
        Assert.Equal((candidate, interview.Id), (issued.Caller, issued.InterviewId));
        Assert.InRange(issued.ExpiresAtUtc, before.AddSeconds(60), DateTime.UtcNow.AddSeconds(60));
    }

    [Fact]
    public async Task should_issue_a_credential_while_the_room_is_open()
    {
        var interviewerId = Guid.NewGuid();
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddMinutes(5), [interviewerId]);

        var result = await IssueAsync(
            applications, interview, InterviewRoomSetup.CompanyUser(interviewerId, _tenant.TenantId));

        Assert.True(result.IsSuccess);
        Assert.Single(_relay.Issued);
    }

    [Fact]
    public async Task should_not_issue_a_credential_once_the_room_has_closed()
    {
        // Started two hours ago and lasted 30 minutes.
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddHours(-2));

        var result = await IssueAsync(applications, interview, InterviewRoomSetup.Candidate(_candidateAccountId));

        Assert.Equal(InterviewErrors.RoomNotOpen.Code, result.Error.Code);
        Assert.Empty(_relay.Issued);
    }

    [Fact]
    public async Task should_not_issue_a_credential_for_a_cancelled_interview()
    {
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddDays(1));
        await using (var db = InterviewRoomSetup.NewDb(_fixture, _tenant))
        {
            var tracked = await db.Interviews.FindAsync(interview.Id);
            tracked!.Cancel(InterviewCancellationReason.Other, null, DateTime.UtcNow);
            await db.SaveChangesAsync();
        }

        var result = await IssueAsync(applications, interview, InterviewRoomSetup.Candidate(_candidateAccountId));

        Assert.Equal(InterviewErrors.RoomNotOpen.Code, result.Error.Code);
        Assert.Empty(_relay.Issued);
    }

    [Fact]
    public async Task should_not_find_the_room_for_a_company_user_off_the_panel()
    {
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddDays(1));

        var result = await IssueAsync(
            applications, interview, InterviewRoomSetup.CompanyUser(Guid.NewGuid(), _tenant.TenantId));

        Assert.Equal(InterviewErrors.NotFound.Code, result.Error.Code);
        Assert.Empty(_relay.Issued);
    }

    [Fact]
    public async Task should_not_find_the_room_for_a_frozen_candidate()
    {
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddDays(1));

        var result = await IssueAsync(
            applications, interview, InterviewRoomSetup.Candidate(_candidateAccountId), isCallerActive: false);

        Assert.Equal(InterviewErrors.NotFound.Code, result.Error.Code);
        Assert.Empty(_relay.Issued);
    }

    private async Task<(Interview Interview, FakeApplicationDirectory Applications)> SeedAsync(
        DateTime scheduledAtUtc, IReadOnlyCollection<Guid>? interviewerUserIds = null)
    {
        await using var db = InterviewRoomSetup.NewDb(_fixture, _tenant);
        return await InterviewRoomSetup.SeedAsync(db, scheduledAtUtc, _candidateAccountId, interviewerUserIds);
    }

    private async Task<Result<InterviewRoomRelayCredential>> IssueAsync(
        FakeApplicationDirectory applications, Interview interview, InterviewRoomCaller caller,
        bool isCallerActive = true)
    {
        await using var db = InterviewRoomSetup.NewDb(_fixture, _tenant);
        var loader = InterviewRoomSetup.NewLoader(db, applications, caller, isCallerActive);
        return await new IssueInterviewRoomNetworkCheckHandler(loader, _relay).Handle(
            new IssueInterviewRoomNetworkCheckCommand(interview.RoomToken!, caller), CancellationToken.None);
    }

    private sealed class RecordingRelayCredentials : IInterviewRoomRelayCredentials
    {
        public List<(InterviewRoomCaller Caller, Guid InterviewId, DateTime ExpiresAtUtc)> Issued { get; } = [];

        public InterviewRoomRelayCredential Issue(InterviewRoomCaller caller, Guid interviewId, DateTime expiresAtUtc)
        {
            Issued.Add((caller, interviewId, expiresAtUtc));
            return new InterviewRoomRelayCredential(["turn:turn.test:3478"], "user", "credential");
        }
    }
}
