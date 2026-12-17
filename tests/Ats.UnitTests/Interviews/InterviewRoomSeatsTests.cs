using Ats.Modules.Interviews.Application;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Shared.Kernel;

namespace Ats.UnitTests.Interviews;

public sealed class InterviewRoomSeatsTests
{
    private static readonly DateTime NowUtc = new(2027, 3, 1, 10, 0, 0, DateTimeKind.Utc);
    private static readonly Guid InterviewId = Guid.NewGuid();
    private static readonly Guid TenantId = Guid.NewGuid();

    private static readonly InterviewRoomDecision Open = new(HasAccess: true, InterviewRoomState.Open, CanStay: true);

    // Between the end of joining and the stay limit.
    private static readonly InterviewRoomDecision Overrun = new(HasAccess: true, InterviewRoomState.Ended, CanStay: true);

    private static readonly InterviewRoomDecision PastStayLimit =
        new(HasAccess: true, InterviewRoomState.Ended, CanStay: false);

    private readonly InterviewRoomSeats _seats = new();

    [Fact]
    public void should_seat_a_participant_while_the_room_is_open()
    {
        var caller = Candidate();

        var taken = Take(caller, "conn-1", Open);

        Assert.True(taken.IsSuccess);
        Assert.Null(taken.Value.Replaced);
        var seat = Assert.Single(taken.Value.Roster.Seats);
        Assert.Equal(caller, seat.Caller);
        Assert.Same(seat, _seats.SeatOf("conn-1"));
    }

    [Fact]
    public void should_refuse_a_newcomer_when_the_room_is_not_open()
    {
        var tooEarly = new InterviewRoomDecision(HasAccess: true, InterviewRoomState.TooEarly, CanStay: false);

        Assert.Equal(InterviewErrors.RoomNotOpen, Take(Candidate(), "conn-1", tooEarly).Error);
        Assert.Equal(InterviewErrors.RoomNotOpen, Take(Candidate(), "conn-2", Overrun).Error);
        Assert.Null(_seats.SeatOf("conn-1"));
    }

    [Fact]
    public void should_refuse_a_caller_without_access()
    {
        var noAccess = new InterviewRoomDecision(HasAccess: false, InterviewRoomState.Open, CanStay: false);

        Assert.Equal(InterviewErrors.NotFound, Take(Candidate(), "conn-1", noAccess).Error);
    }

    [Fact]
    public void should_keep_the_candidates_seat_when_a_large_panel_fills_its_own()
    {
        // A panel booked before the interviewer limit can have more people than the room has seats.
        for (var i = 0; i < Interview.MaxInterviewers; i++)
            Assert.True(Take(Interviewer(), $"panel-{i}", Open).IsSuccess);

        Assert.Equal(InterviewErrors.RoomFull, Take(Interviewer(), "panel-extra", Open).Error);
        Assert.True(Take(Candidate(), "candidate", Open).IsSuccess);
    }

    [Fact]
    public void should_have_one_candidate_seat()
    {
        Take(Candidate(), "conn-1", Open);

        Assert.Equal(InterviewErrors.RoomFull, Take(Candidate(), "conn-2", Open).Error);
    }

    [Fact]
    public void should_hand_the_seat_to_the_same_persons_newer_connection()
    {
        var caller = Interviewer();
        var first = Take(caller, "old-tab", Open).Value.Seat;

        var taken = Take(caller, "new-tab", Open).Value;

        Assert.Equal(first, taken.Replaced);
        Assert.NotEqual(first.SessionId, taken.Seat.SessionId);
        Assert.Equal(taken.Seat, Assert.Single(taken.Roster.Seats));
        Assert.Null(_seats.SeatOf("old-tab"));
    }

    [Fact]
    public void should_let_someone_already_in_reconnect_after_joining_ends()
    {
        var caller = Candidate();
        Take(caller, "conn-1", Open);

        Assert.True(Take(caller, "conn-2", Overrun).IsSuccess);
    }

    [Fact]
    public void should_not_hand_over_a_seat_its_holder_may_no_longer_keep()
    {
        var caller = Candidate();
        Take(caller, "conn-1", Open);

        Assert.Equal(InterviewErrors.RoomNotOpen, Take(caller, "conn-2", PastStayLimit).Error);
        Assert.NotNull(_seats.SeatOf("conn-1"));
    }

    [Fact]
    public void should_not_let_a_connection_that_was_taken_over_free_its_successors_seat()
    {
        var caller = Candidate();
        Take(caller, "old-tab", Open);
        Take(caller, "new-tab", Open);

        Assert.Null(_seats.Release("old-tab"));
        Assert.NotNull(_seats.SeatOf("new-tab"));
    }

    [Fact]
    public void should_free_the_seat_when_its_connection_closes()
    {
        Take(Candidate(), "conn-1", Open);
        var interviewer = Take(Interviewer(), "conn-2", Open).Value.Seat;

        var roster = _seats.Release("conn-1");

        Assert.Equal(interviewer, Assert.Single(roster!.Seats));
        Assert.True(Take(Candidate(), "conn-3", Open).IsSuccess);
    }

    [Fact]
    public void should_raise_the_version_with_every_change()
    {
        var joined = Take(Candidate(), "conn-1", Open).Value.Roster.Version;
        var secondJoined = Take(Interviewer(), "conn-2", Open).Value.Roster.Version;
        var left = _seats.Release("conn-1")!.Version;

        Assert.True(joined < secondJoined && secondJoined < left);
    }

    [Fact]
    public void should_answer_the_ticket_endpoint_without_taking_a_seat()
    {
        Take(Candidate(), "conn-1", Open);

        Assert.Equal(InterviewErrors.RoomFull, _seats.CanTake(InterviewId, Candidate(), Open).Error);
        Assert.True(_seats.CanTake(InterviewId, Interviewer(), Open).IsSuccess);
        Assert.Empty(_seats.Release("conn-1")!.Seats);
    }

    [Fact]
    public void should_find_a_session_only_in_its_own_room()
    {
        var seat = Take(Candidate(), "conn-1", Open).Value.Seat;

        Assert.Equal(seat, _seats.FindInRoom(InterviewId, seat.SessionId));
        Assert.Null(_seats.FindInRoom(Guid.NewGuid(), seat.SessionId));
    }

    [Fact]
    public void should_close_only_the_connections_whose_access_ran_out()
    {
        var closed = new List<string>();
        Take(Candidate(), "expired", Open, NowUtc.AddTicks(-1), () => closed.Add("expired"));
        Take(Interviewer(), "current", Open, NowUtc, () => closed.Add("current"));

        _seats.CloseExpired(NowUtc);

        Assert.Equal(["expired"], closed);
    }

    [Fact]
    public void should_keep_a_renewed_connection_open_past_its_old_expiry()
    {
        var closed = false;
        Take(Candidate(), "conn-1", Open, NowUtc, () => closed = true);

        Assert.True(_seats.Renew("conn-1", NowUtc.AddMinutes(15)));
        _seats.CloseExpired(NowUtc.AddMinutes(1));

        Assert.False(closed);
    }

    private Result<InterviewRoomSeatTaken> Take(
        InterviewRoomCaller caller, string connectionId, InterviewRoomDecision decision,
        DateTime? accessExpiresAtUtc = null, Action? abort = null) =>
        _seats.TryTake(
            InterviewId, caller, connectionId, abort ?? (() => { }), decision,
            accessExpiresAtUtc ?? NowUtc.AddMinutes(15));

    private static InterviewRoomCaller Candidate() => new(InterviewRoomRole.Candidate, Guid.NewGuid(), TenantId: null);

    private static InterviewRoomCaller Interviewer() => new(InterviewRoomRole.Interviewer, Guid.NewGuid(), TenantId);
}
