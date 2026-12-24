using Ats.Modules.Interviews.Domain;
using Ats.Shared.Kernel;

namespace Ats.Modules.Interviews.Application.Interviews;

// One per participant. SessionId is what the others see; Abort closes the connection. A seat whose
// connection dropped has no ConnectionId and is kept until HeldUntilUtc, so its holder can come back.
// The name is not part of Caller: a seat is found by its caller, and a name can change.
public sealed record InterviewRoomSeat(
    Guid SessionId,
    Guid InterviewId,
    InterviewRoomCaller Caller,
    string CallerName,
    string? ConnectionId,
    Action Abort,
    DateTime AccessExpiresAtUtc,
    DateTime? HeldUntilUtc = null,
    bool IsCameraOn = false,
    bool IsSharingScreen = false)
{
    public bool IsConnected => ConnectionId is not null;
}

// Everyone in one room. Version only goes up, so a client that gets an older list after a newer one
// can tell and skip it.
public sealed record InterviewRoomRoster(long Version, IReadOnlyList<InterviewRoomSeat> Seats);

// How a new connection relates to a seat its caller may already have: the session it had, and whether
// the person agreed to move the call here from their other tab or device.
public sealed record InterviewRoomSeatClaim(Guid? ResumeSessionId = null, bool IsMovingHere = false);

// Replaced is the same person's previous connection, which has to be closed.
public sealed record InterviewRoomSeatTaken(
    InterviewRoomSeat Seat, InterviewRoomSeat? Replaced, InterviewRoomRoster Roster);

// The seats taken away at once, and the room as it is without them.
public sealed record InterviewRoomRemoved(IReadOnlyList<InterviewRoomSeat> Seats, InterviewRoomRoster Roster);

// Who is in which call. In memory, so the API runs as one instance; a second would need this in Redis.
public sealed class InterviewRoomSeats
{
    // Long enough for a reload or a network switch; the seat counts as taken while it is held.
    public static readonly TimeSpan HoldAfterDrop = TimeSpan.FromSeconds(30);

    private readonly object _gate = new();
    private readonly Dictionary<Guid, List<InterviewRoomSeat>> _seatsByInterview = new();
    private readonly Dictionary<string, InterviewRoomSeat> _seatsByConnection = new();
    private long _version;

    // The ticket endpoint asks first, so the caller hears why straight away; TryTake decides.
    public Result CanTake(Guid interviewId, InterviewRoomCaller caller, InterviewRoomDecision decision)
    {
        lock (_gate)
            return Admit(interviewId, caller, decision, out _);
    }

    // Naming the session of the caller's own seat resumes it, so the others' links to that session carry
    // on; anything else starts a new session. A seat still connected elsewhere moves only when asked to.
    public Result<InterviewRoomSeatTaken> TryTake(
        Guid interviewId, InterviewRoomCaller caller, string callerName, string connectionId, Action abort,
        InterviewRoomDecision decision, DateTime accessExpiresAtUtc, InterviewRoomSeatClaim? claim = null)
    {
        claim ??= new InterviewRoomSeatClaim();
        lock (_gate)
        {
            var admission = Admit(interviewId, caller, decision, out var current);
            if (admission.IsFailure)
                return Result.Failure<InterviewRoomSeatTaken>(admission.Error);

            var isResuming = current is not null && current.SessionId == claim.ResumeSessionId;
            if (current is { IsConnected: true } && !isResuming && !claim.IsMovingHere)
                return Result.Failure<InterviewRoomSeatTaken>(InterviewErrors.RoomJoinedElsewhere);

            var sessionId = isResuming ? current!.SessionId : Guid.NewGuid();
            // The media of a resumed session never stopped, so its picture is as the others last heard.
            var seat = new InterviewRoomSeat(
                sessionId, interviewId, caller, callerName, connectionId, abort, accessExpiresAtUtc,
                IsCameraOn: isResuming && current!.IsCameraOn,
                IsSharingScreen: isResuming && current!.IsSharingScreen);
            if (current is null)
                Add(seat);
            else
                Replace(current, seat);

            var replaced = current is { IsConnected: true } ? current : null;
            return Result.Success(new InterviewRoomSeatTaken(seat, replaced, RosterOf(interviewId)));
        }
    }

    // On purpose, so the seat is free at once.
    public InterviewRoomRoster? Leave(string connectionId)
    {
        lock (_gate)
        {
            if (!_seatsByConnection.TryGetValue(connectionId, out var seat))
                return null;

            Remove(seat);
            return RosterOf(seat.InterviewId);
        }
    }

    // By connection, so a connection that was taken over or has left can't touch the seat afterwards.
    public InterviewRoomRoster? Drop(string connectionId, DateTime nowUtc)
    {
        lock (_gate)
        {
            if (!_seatsByConnection.TryGetValue(connectionId, out var seat))
                return null;

            var held = seat with { ConnectionId = null, Abort = static () => { }, HeldUntilUtc = nowUtc + HoldAfterDrop };
            Replace(seat, held);
            return RosterOf(seat.InterviewId);
        }
    }

    // The rooms that lost someone, each with its new list.
    public IReadOnlyList<InterviewRoomRoster> ExpireHolds(DateTime nowUtc)
    {
        lock (_gate)
        {
            var expired = _seatsByInterview.Values
                .SelectMany(seats => seats)
                .Where(seat => seat.HeldUntilUtc <= nowUtc)
                .ToList();
            foreach (var seat in expired)
                Remove(seat);

            return expired.Select(seat => seat.InterviewId).Distinct().Select(RosterOf).ToList();
        }
    }

    public IReadOnlyList<InterviewRoomCaller> CallersIn(Guid interviewId)
    {
        lock (_gate)
            return SeatsIn(interviewId).Select(seat => seat.Caller).ToList();
    }

    // For people who may no longer stay: by caller, so a connection that replaced theirs meanwhile goes
    // too, and with no hold.
    public InterviewRoomRemoved? RemoveFrom(Guid interviewId, IReadOnlyCollection<InterviewRoomCaller> callers)
    {
        lock (_gate)
        {
            var removed = SeatsIn(interviewId).Where(seat => callers.Contains(seat.Caller)).ToList();
            if (removed.Count == 0)
                return null;

            foreach (var seat in removed)
                Remove(seat);
            return new InterviewRoomRemoved(removed, RosterOf(interviewId));
        }
    }

    public InterviewRoomSeat? SeatOf(string connectionId)
    {
        lock (_gate)
            return _seatsByConnection.GetValueOrDefault(connectionId);
    }

    public InterviewRoomSeat? FindInRoom(Guid interviewId, Guid sessionId)
    {
        lock (_gate)
            return SeatsIn(interviewId).FirstOrDefault(seat => seat.SessionId == sessionId);
    }

    public bool Renew(string connectionId, DateTime accessExpiresAtUtc)
    {
        lock (_gate)
        {
            if (!_seatsByConnection.TryGetValue(connectionId, out var seat))
                return false;

            Replace(seat, seat with { AccessExpiresAtUtc = accessExpiresAtUtc });
            return true;
        }
    }

    public InterviewRoomRoster? SetCameraOn(string connectionId, bool isCameraOn) =>
        Change(connectionId, seat => seat with { IsCameraOn = isCameraOn });

    public InterviewRoomRoster? SetSharingScreen(string connectionId, bool isSharingScreen) =>
        Change(connectionId, seat => seat with { IsSharingScreen = isSharingScreen });

    // The seats stay until their connections report closed, and Drop holds them then.
    public void CloseExpired(DateTime nowUtc)
    {
        List<InterviewRoomSeat> expired;
        lock (_gate)
            expired = _seatsByConnection.Values.Where(seat => seat.AccessExpiresAtUtc < nowUtc).ToList();

        // Outside the lock: closing a connection runs SignalR code that comes back here to drop the seat.
        foreach (var seat in expired)
            seat.Abort();
    }

    // Null when nothing changed, so the room only hears about real changes.
    private InterviewRoomRoster? Change(string connectionId, Func<InterviewRoomSeat, InterviewRoomSeat> change)
    {
        lock (_gate)
        {
            if (!_seatsByConnection.TryGetValue(connectionId, out var seat))
                return null;

            var changed = change(seat);
            if (changed == seat)
                return null;

            Replace(seat, changed);
            return RosterOf(seat.InterviewId);
        }
    }

    // Someone already in, connected or held, only needs to be allowed to stay; a newcomer needs the room
    // open and a free seat.
    private Result Admit(
        Guid interviewId, InterviewRoomCaller caller, InterviewRoomDecision decision, out InterviewRoomSeat? current)
    {
        current = SeatsIn(interviewId).FirstOrDefault(seat => seat.Caller == caller);
        if (!decision.HasAccess)
            return Result.Failure(InterviewErrors.NotFound);
        if (current is not null)
            return decision.CanStay ? Result.Success() : Result.Failure(InterviewErrors.RoomNotOpen);
        if (decision.State != InterviewRoomState.Open)
            return Result.Failure(InterviewErrors.RoomNotOpen);

        var taken = SeatsIn(interviewId).Count(seat => seat.Caller.Role == caller.Role);
        return taken < SeatsFor(caller.Role) ? Result.Success() : Result.Failure(InterviewErrors.RoomFull);
    }

    // Per role, so a panel booked before the interviewer limit can't fill the candidate's seat.
    private static int SeatsFor(InterviewRoomRole role) =>
        role == InterviewRoomRole.Candidate ? 1 : Interview.MaxInterviewers;

    private IReadOnlyList<InterviewRoomSeat> SeatsIn(Guid interviewId) =>
        _seatsByInterview.TryGetValue(interviewId, out var seats) ? seats : [];

    private InterviewRoomRoster RosterOf(Guid interviewId) => new(++_version, SeatsIn(interviewId).ToList());

    private void Add(InterviewRoomSeat seat)
    {
        IndexConnection(seat);
        if (!_seatsByInterview.TryGetValue(seat.InterviewId, out var seats))
            _seatsByInterview[seat.InterviewId] = seats = [];
        seats.Add(seat);
    }

    // In place, so the room's order doesn't change and the tiles on screen don't swap.
    private void Replace(InterviewRoomSeat current, InterviewRoomSeat updated)
    {
        UnindexConnection(current);
        IndexConnection(updated);
        var seats = _seatsByInterview[current.InterviewId];
        seats[seats.IndexOf(current)] = updated;
    }

    private void Remove(InterviewRoomSeat seat)
    {
        UnindexConnection(seat);
        var seats = _seatsByInterview[seat.InterviewId];
        seats.Remove(seat);
        if (seats.Count == 0)
            _seatsByInterview.Remove(seat.InterviewId);
    }

    private void IndexConnection(InterviewRoomSeat seat)
    {
        if (seat.ConnectionId is not null)
            _seatsByConnection[seat.ConnectionId] = seat;
    }

    private void UnindexConnection(InterviewRoomSeat seat)
    {
        if (seat.ConnectionId is not null)
            _seatsByConnection.Remove(seat.ConnectionId);
    }
}
