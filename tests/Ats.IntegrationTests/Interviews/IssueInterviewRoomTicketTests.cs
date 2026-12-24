using Ats.IntegrationTests.Shared;
using Ats.Modules.Interviews.Application;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Shared.Kernel;

namespace Ats.IntegrationTests.Interviews;

[Collection("Integration")]
public sealed class IssueInterviewRoomTicketTests
{
    private readonly PostgresContainerFixture _fixture;
    private readonly FixedTenant _tenant = new(Guid.NewGuid());
    private readonly Guid _candidateAccountId = Guid.NewGuid();
    private readonly RecordingTicketStore _tickets = new();
    private readonly InterviewRoomSeats _seats = new();

    public IssueInterviewRoomTicketTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_issue_a_ticket_for_the_caller_and_the_room()
    {
        // Inside the 10-minute lead window, so the room is open.
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddMinutes(5));
        var caller = InterviewRoomSetup.Candidate(_candidateAccountId);

        var result = await IssueAsync(applications, interview, caller);

        Assert.True(result.IsSuccess);
        Assert.Equal(RecordingTicketStore.Ticket, result.Value.Ticket);
        Assert.Equal(new InterviewRoomTicketClaims(interview.RoomToken!, caller), Assert.Single(_tickets.Issued));
    }

    [Fact]
    public async Task should_not_issue_a_ticket_before_the_room_opens()
    {
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddDays(1));

        var result = await IssueAsync(applications, interview, InterviewRoomSetup.Candidate(_candidateAccountId));

        Assert.Equal(InterviewErrors.RoomNotOpen.Code, result.Error.Code);
        Assert.Empty(_tickets.Issued);
    }

    [Fact]
    public async Task should_not_issue_a_ticket_once_the_room_has_closed()
    {
        // Started two hours ago and lasted 30 minutes, so the 15-minute grace is long over.
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddHours(-2));

        var result = await IssueAsync(applications, interview, InterviewRoomSetup.Candidate(_candidateAccountId));

        Assert.Equal(InterviewErrors.RoomNotOpen.Code, result.Error.Code);
        Assert.Empty(_tickets.Issued);
    }

    // The client renews its access with a new ticket every 10 minutes, also while a call runs over.
    [Fact]
    public async Task should_issue_a_ticket_to_someone_already_in_after_joining_ends()
    {
        // Ended 20 minutes ago: joining closed 5 minutes ago, staying is allowed for 40 more.
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddMinutes(-50));
        var caller = InterviewRoomSetup.Candidate(_candidateAccountId);
        SeatInRoom(interview, caller);

        var result = await IssueAsync(applications, interview, caller);

        Assert.True(result.IsSuccess);
    }

    [Fact]
    public async Task should_not_issue_a_ticket_when_every_seat_for_the_callers_role_is_taken()
    {
        var interviewerId = Guid.NewGuid();
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddMinutes(5), [interviewerId]);
        for (var i = 0; i < Interview.MaxInterviewers; i++)
            SeatInRoom(interview, InterviewRoomSetup.CompanyUser(Guid.NewGuid(), _tenant.TenantId));

        var result = await IssueAsync(applications, interview, InterviewRoomSetup.CompanyUser(interviewerId, _tenant.TenantId));

        Assert.Equal(InterviewErrors.RoomFull.Code, result.Error.Code);
        Assert.Empty(_tickets.Issued);
    }

    [Fact]
    public async Task should_not_find_the_room_for_a_company_user_off_the_panel()
    {
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddMinutes(5));

        var result = await IssueAsync(applications, interview, InterviewRoomSetup.CompanyUser(Guid.NewGuid(), _tenant.TenantId));

        Assert.Equal(InterviewErrors.NotFound.Code, result.Error.Code);
        Assert.Empty(_tickets.Issued);
    }

    [Fact]
    public async Task should_report_the_ticket_store_being_down()
    {
        var (interview, applications) = await SeedAsync(DateTime.UtcNow.AddMinutes(5));
        _tickets.IsReachable = false;

        var result = await IssueAsync(applications, interview, InterviewRoomSetup.Candidate(_candidateAccountId));

        Assert.Equal(InterviewErrors.RoomTicketUnavailable.Code, result.Error.Code);
    }

    private async Task<(Interview Interview, FakeApplicationDirectory Applications)> SeedAsync(
        DateTime scheduledAtUtc, IReadOnlyCollection<Guid>? interviewerUserIds = null)
    {
        await using var db = InterviewRoomSetup.NewDb(_fixture, _tenant);
        return await InterviewRoomSetup.SeedAsync(db, scheduledAtUtc, _candidateAccountId, interviewerUserIds);
    }

    // What a call connection does when it joins.
    private void SeatInRoom(Interview interview, InterviewRoomCaller caller) =>
        Assert.True(_seats.TryTake(
            interview.Id, caller, "Selin Kaya", Guid.NewGuid().ToString(), () => { },
            new InterviewRoomDecision(HasAccess: true, InterviewRoomState.Open, CanStay: true),
            DateTime.UtcNow.AddMinutes(15)).IsSuccess);

    private async Task<Result<InterviewRoomTicketDto>> IssueAsync(
        FakeApplicationDirectory applications, Interview interview, InterviewRoomCaller caller)
    {
        await using var db = InterviewRoomSetup.NewDb(_fixture, _tenant);
        var loader = InterviewRoomSetup.NewLoader(db, applications, caller);
        return await new IssueInterviewRoomTicketHandler(loader, _seats, _tickets).Handle(
            new IssueInterviewRoomTicketCommand(interview.RoomToken!, caller), CancellationToken.None);
    }

    // Hands out one fixed ticket and records what it stood for.
    private sealed class RecordingTicketStore : IInterviewRoomTicketStore
    {
        public const string Ticket = "test-ticket";

        public List<InterviewRoomTicketClaims> Issued { get; } = [];

        public bool IsReachable { get; set; } = true;

        public Task<string?> IssueAsync(InterviewRoomTicketClaims claims)
        {
            if (!IsReachable)
                return Task.FromResult<string?>(null);

            Issued.Add(claims);
            return Task.FromResult<string?>(Ticket);
        }

        public Task<InterviewRoomTicketClaims?> ConsumeAsync(string ticket) =>
            throw new NotSupportedException("The handler only issues tickets.");
    }
}
