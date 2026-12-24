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
    private const string Name = "Selin Kaya";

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
    public void should_not_hand_a_connected_seat_to_another_tab_before_the_person_agrees()
    {
        var caller = Interviewer();
        var first = Take(caller, "old-tab", Open).Value.Seat;

        Assert.Equal(InterviewErrors.RoomJoinedElsewhere, Take(caller, "new-tab", Open).Error);
        Assert.Equal(first, _seats.SeatOf("old-tab"));
        Assert.Null(_seats.SeatOf("new-tab"));
    }

    [Fact]
    public void should_move_the_seat_to_another_tab_once_the_person_agrees()
    {
        var caller = Interviewer();
        var first = Take(caller, "old-tab", Open).Value.Seat;

        var taken = Take(caller, "new-tab", Open, isMovingHere: true).Value;

        Assert.Equal(first, taken.Replaced);
        Assert.NotEqual(first.SessionId, taken.Seat.SessionId);
        Assert.Equal(taken.Seat, Assert.Single(taken.Roster.Seats));
        Assert.Null(_seats.SeatOf("old-tab"));
    }

    [Fact]
    public void should_turn_away_the_old_tab_coming_back_after_the_call_moved()
    {
        var caller = Candidate();
        var first = Take(caller, "old-tab", Open).Value.Seat;
        var moved = Take(caller, "new-tab", Open, isMovingHere: true).Value.Seat;

        var back = Take(caller, "old-tab-again", Open, resumeSessionId: first.SessionId);

        Assert.Equal(InterviewErrors.RoomJoinedElsewhere, back.Error);
        Assert.Equal(moved, _seats.SeatOf("new-tab"));
    }

    [Fact]
    public void should_let_someone_already_in_reconnect_after_joining_ends()
    {
        var caller = Candidate();
        var first = Take(caller, "conn-1", Open).Value.Seat;

        Assert.True(Take(caller, "conn-2", Overrun, resumeSessionId: first.SessionId).IsSuccess);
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
    public void should_not_let_a_connection_that_was_taken_over_touch_its_successors_seat()
    {
        var caller = Candidate();
        Take(caller, "old-tab", Open);
        Take(caller, "new-tab", Open, isMovingHere: true);

        Assert.Null(_seats.Drop("old-tab", NowUtc));
        Assert.Null(_seats.Leave("old-tab"));
        Assert.True(_seats.SeatOf("new-tab")!.IsConnected);
    }

    [Fact]
    public void should_free_the_seat_at_once_when_its_holder_leaves()
    {
        Take(Candidate(), "conn-1", Open);
        var interviewer = Take(Interviewer(), "conn-2", Open).Value.Seat;

        var roster = _seats.Leave("conn-1");

        Assert.Equal(interviewer, Assert.Single(roster!.Seats));
        Assert.True(Take(Candidate(), "conn-3", Open).IsSuccess);
    }

    [Fact]
    public void should_hold_the_seat_of_a_connection_that_dropped()
    {
        var dropped = Take(Candidate(), "conn-1", Open).Value.Seat;

        var roster = _seats.Drop("conn-1", NowUtc);

        var held = Assert.Single(roster!.Seats);
        Assert.Equal(dropped.SessionId, held.SessionId);
        Assert.False(held.IsConnected);
        Assert.Null(_seats.SeatOf("conn-1"));
        Assert.Equal(InterviewErrors.RoomFull, Take(Candidate(), "conn-2", Open).Error);
    }

    [Fact]
    public void should_give_a_held_seat_back_with_its_session_to_its_holder()
    {
        var caller = Candidate();
        var first = Take(caller, "conn-1", Open).Value.Seat;
        _seats.Drop("conn-1", NowUtc);

        var back = Take(caller, "conn-2", Open, resumeSessionId: first.SessionId).Value;

        Assert.Equal(first.SessionId, back.Seat.SessionId);
        Assert.Null(back.Replaced);
        Assert.True(Assert.Single(back.Roster.Seats).IsConnected);
    }

    [Fact]
    public void should_find_the_seat_of_someone_whose_name_changed_meanwhile()
    {
        var caller = Candidate();
        var first = Take(caller, "conn-1", Open, name: "Jane Doe").Value.Seat;
        _seats.Drop("conn-1", NowUtc);

        var back = Take(caller, "conn-2", Open, resumeSessionId: first.SessionId, name: "Jane Roe").Value;

        Assert.Equal(first.SessionId, back.Seat.SessionId);
        Assert.Equal("Jane Roe", Assert.Single(back.Roster.Seats).CallerName);
    }

    [Fact]
    public void should_start_a_new_session_for_a_return_that_does_not_name_the_held_one()
    {
        // A reload: the page lost its links, so the others must start theirs again too.
        var caller = Candidate();
        var first = Take(caller, "conn-1", Open).Value.Seat;
        _seats.Drop("conn-1", NowUtc);

        var back = Take(caller, "conn-2", Open).Value;

        Assert.NotEqual(first.SessionId, back.Seat.SessionId);
        Assert.Single(back.Roster.Seats);
    }

    [Fact]
    public void should_resume_over_a_connection_the_server_has_not_seen_drop_yet()
    {
        var caller = Interviewer();
        var first = Take(caller, "conn-1", Open).Value.Seat;

        var back = Take(caller, "conn-2", Open, resumeSessionId: first.SessionId).Value;

        Assert.Equal(first.SessionId, back.Seat.SessionId);
        Assert.Equal(first, back.Replaced);
        Assert.Null(_seats.SeatOf("conn-1"));
    }

    [Fact]
    public void should_never_hand_someone_else_their_held_session()
    {
        var candidate = Candidate();
        Take(candidate, "candidate", Open);
        var interviewer = Take(Interviewer(), "interviewer", Open).Value.Seat;
        _seats.Drop("candidate", NowUtc);
        _seats.Drop("interviewer", NowUtc);

        var taken = Take(candidate, "candidate-again", Open, resumeSessionId: interviewer.SessionId).Value;

        Assert.NotEqual(interviewer.SessionId, taken.Seat.SessionId);
        Assert.False(_seats.FindInRoom(InterviewId, interviewer.SessionId)!.IsConnected);
    }

    [Fact]
    public void should_let_someone_who_dropped_back_in_after_joining_ends()
    {
        var caller = Candidate();
        Take(caller, "conn-1", Open);
        _seats.Drop("conn-1", NowUtc);

        Assert.True(Take(caller, "conn-2", Overrun).IsSuccess);
    }

    [Fact]
    public void should_free_a_held_seat_once_its_hold_runs_out()
    {
        Take(Candidate(), "conn-1", Open);
        var interviewer = Take(Interviewer(), "conn-2", Open).Value.Seat;
        _seats.Drop("conn-1", NowUtc);

        Assert.Empty(_seats.ExpireHolds(NowUtc + InterviewRoomSeats.HoldAfterDrop - TimeSpan.FromTicks(1)));
        var roster = Assert.Single(_seats.ExpireHolds(NowUtc + InterviewRoomSeats.HoldAfterDrop));

        Assert.Equal(interviewer, Assert.Single(roster.Seats));
        Assert.True(Take(Candidate(), "conn-3", Open).IsSuccess);
    }

    [Fact]
    public void should_list_only_the_people_in_the_room()
    {
        var candidate = Candidate();
        var interviewer = Interviewer();
        Take(candidate, "candidate", Open);
        Take(interviewer, "interviewer", Open);
        _seats.Drop("interviewer", NowUtc);
        _seats.TryTake(
            Guid.NewGuid(), Interviewer(), Name, "elsewhere", () => { }, Open, NowUtc.AddMinutes(15),
            new InterviewRoomSeatClaim());

        Assert.Equal([candidate, interviewer], _seats.CallersIn(InterviewId));
    }

    [Fact]
    public void should_send_out_connected_and_held_seats_with_no_hold()
    {
        var candidate = Take(Candidate(), "candidate", Open).Value;
        var interviewer = Take(Interviewer(), "interviewer", Open).Value.Seat;
        var droppedCaller = Interviewer();
        Take(droppedCaller, "dropped", Open);
        var before = _seats.Drop("dropped", NowUtc)!;
        var dropped = before.Seats.Single(seat => seat.Caller == droppedCaller);

        var removed = _seats.RemoveFrom(InterviewId, [interviewer.Caller, dropped.Caller]);

        Assert.Equal([interviewer, dropped], removed!.Seats);
        Assert.Equal([candidate.Seat], removed.Roster.Seats);
        Assert.True(removed.Roster.Version > before.Version);
        Assert.Null(_seats.SeatOf("interviewer"));
        Assert.Null(_seats.FindInRoom(InterviewId, interviewer.SessionId));
        Assert.Null(_seats.FindInRoom(InterviewId, dropped.SessionId));
    }

    [Fact]
    public void should_send_out_a_caller_by_who_they_are_not_by_connection()
    {
        // The tab that took the call over meanwhile has to go too.
        var caller = Interviewer();
        Take(caller, "old-tab", Open);
        Take(caller, "new-tab", Open, isMovingHere: true);

        var removed = _seats.RemoveFrom(InterviewId, [caller]);

        Assert.Equal("new-tab", Assert.Single(removed!.Seats).ConnectionId);
        Assert.Empty(_seats.CallersIn(InterviewId));
    }

    [Fact]
    public void should_change_nothing_when_no_one_sent_out_is_in_the_room()
    {
        var candidate = Candidate();
        Take(candidate, "candidate", Open);

        Assert.Null(_seats.RemoveFrom(InterviewId, [Interviewer()]));
        Assert.Equal([candidate], _seats.CallersIn(InterviewId));
    }

    [Fact]
    public void should_keep_the_order_of_the_room_as_seats_change()
    {
        var candidate = Candidate();
        var first = Take(candidate, "candidate", Open).Value.Seat;
        Take(Interviewer(), "interviewer-1", Open);
        Take(Interviewer(), "interviewer-2", Open);

        _seats.Drop("candidate", NowUtc);
        _seats.Renew("interviewer-1", NowUtc.AddMinutes(15));
        var roster = Take(candidate, "candidate-again", Open, resumeSessionId: first.SessionId).Value.Roster;

        Assert.Equal(
            ["candidate-again", "interviewer-1", "interviewer-2"], roster.Seats.Select(seat => seat.ConnectionId));
    }

    [Fact]
    public void should_tell_the_room_when_a_camera_goes_on_or_off_and_only_then()
    {
        var joined = Take(Candidate(), "conn-1", Open).Value;
        Assert.False(joined.Seat.IsCameraOn);

        var on = _seats.SetCameraOn("conn-1", true);
        var stillOn = _seats.SetCameraOn("conn-1", true);
        var off = _seats.SetCameraOn("conn-1", false);

        Assert.True(Assert.Single(on!.Seats).IsCameraOn);
        Assert.Null(stillOn);
        Assert.False(Assert.Single(off!.Seats).IsCameraOn);
        Assert.True(joined.Roster.Version < on.Version && on.Version < off.Version);
        Assert.Null(_seats.SetCameraOn("unknown", true));
    }

    [Fact]
    public void should_tell_the_room_about_a_shared_screen_and_leave_the_camera_state_alone()
    {
        var joined = Take(Candidate(), "conn-1", Open).Value;
        _seats.SetCameraOn("conn-1", true);

        var sharing = Assert.Single(_seats.SetSharingScreen("conn-1", true)!.Seats);
        var stillSharing = _seats.SetSharingScreen("conn-1", true);
        var stopped = Assert.Single(_seats.SetSharingScreen("conn-1", false)!.Seats);

        Assert.False(joined.Seat.IsSharingScreen);
        Assert.True(sharing is { IsSharingScreen: true, IsCameraOn: true });
        Assert.Null(stillSharing);
        Assert.True(stopped is { IsSharingScreen: false, IsCameraOn: true });
    }

    [Fact]
    public void should_keep_the_picture_state_through_a_drop_and_a_return_with_the_same_session()
    {
        var caller = Candidate();
        var first = Take(caller, "conn-1", Open).Value.Seat;
        _seats.SetCameraOn("conn-1", true);
        _seats.SetSharingScreen("conn-1", true);

        var held = Assert.Single(_seats.Drop("conn-1", NowUtc)!.Seats);
        var back = Take(caller, "conn-2", Open, resumeSessionId: first.SessionId).Value.Seat;

        Assert.True(held is { IsCameraOn: true, IsSharingScreen: true });
        Assert.True(back is { IsCameraOn: true, IsSharingScreen: true });
    }

    [Fact]
    public void should_not_carry_the_picture_state_over_to_a_new_session()
    {
        // Another tab or a reloaded page: its camera may well be off, and it shares no screen.
        var caller = Candidate();
        Take(caller, "old-tab", Open);
        _seats.SetCameraOn("old-tab", true);
        _seats.SetSharingScreen("old-tab", true);

        var moved = Take(caller, "new-tab", Open, isMovingHere: true).Value.Seat;

        Assert.True(moved is { IsCameraOn: false, IsSharingScreen: false });
    }

    [Fact]
    public void should_raise_the_version_with_every_change()
    {
        var joined = Take(Candidate(), "conn-1", Open).Value.Roster.Version;
        var secondJoined = Take(Interviewer(), "conn-2", Open).Value.Roster.Version;
        var dropped = _seats.Drop("conn-1", NowUtc)!.Version;
        var left = _seats.Leave("conn-2")!.Version;

        Assert.True(joined < secondJoined && secondJoined < dropped && dropped < left);
    }

    [Fact]
    public void should_answer_the_ticket_endpoint_without_taking_a_seat()
    {
        Take(Candidate(), "conn-1", Open);

        Assert.Equal(InterviewErrors.RoomFull, _seats.CanTake(InterviewId, Candidate(), Open).Error);
        Assert.True(_seats.CanTake(InterviewId, Interviewer(), Open).IsSuccess);
        Assert.Empty(_seats.Leave("conn-1")!.Seats);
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
        DateTime? accessExpiresAtUtc = null, Action? abort = null, Guid? resumeSessionId = null,
        bool isMovingHere = false, string name = Name) =>
        _seats.TryTake(
            InterviewId, caller, name, connectionId, abort ?? (() => { }), decision,
            accessExpiresAtUtc ?? NowUtc.AddMinutes(15), new InterviewRoomSeatClaim(resumeSessionId, isMovingHere));

    private static InterviewRoomCaller Candidate() => new(InterviewRoomRole.Candidate, Guid.NewGuid(), TenantId: null);

    private static InterviewRoomCaller Interviewer() => new(InterviewRoomRole.Interviewer, Guid.NewGuid(), TenantId);
}
