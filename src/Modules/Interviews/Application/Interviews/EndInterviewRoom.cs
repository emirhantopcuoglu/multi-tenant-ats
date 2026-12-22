using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Interviews.Application.Interviews;

public sealed record EndInterviewRoomCommand(string RoomToken, InterviewRoomCaller Caller) : ICommand<bool>;

// Closes the room for good and sends everyone out. The interview stays open for its outcome, which is
// still recorded from its own page.
public sealed class EndInterviewRoomHandler : ICommandHandler<EndInterviewRoomCommand, bool>
{
    private readonly InterviewRoomAccessLoader _loader;
    private readonly IInterviewsDbContext _db;
    private readonly IInterviewRoomAccessRecheck _room;

    public EndInterviewRoomHandler(
        InterviewRoomAccessLoader loader, IInterviewsDbContext db, IInterviewRoomAccessRecheck room)
    {
        _loader = loader;
        _db = db;
        _room = room;
    }

    public async Task<Result<bool>> Handle(EndInterviewRoomCommand command, CancellationToken ct)
    {
        var facts = await _loader.LoadAsync(command.RoomToken, command.Caller, ct);
        var nowUtc = DateTime.UtcNow;
        if (facts is null || !InterviewRoomAccess.Evaluate(command.Caller, facts, nowUtc).HasAccess)
            return Result.Failure<bool>(InterviewErrors.NotFound);
        if (!InterviewRoomAccess.CanEndForEveryone(command.Caller))
            return Result.Failure<bool>(InterviewErrors.RoomEndNotAllowed);

        // The caller's own tenant: the access check above made sure it is the interview's.
        var interview = await _db.Interviews.FirstOrDefaultAsync(i => i.Id == facts.Interview.Id, ct);
        if (interview is null)
            return Result.Failure<bool>(InterviewErrors.NotFound);

        try
        {
            interview.EndRoom(nowUtc);
        }
        catch (InvalidOperationException)
        {
            return Result.Failure<bool>(InterviewErrors.RoomNotOpen);
        }

        await _db.SaveChangesAsync(ct);
        await _room.RecheckAsync(interview, InterviewRoomRemoval.Ended);
        return Result.Success(true);
    }
}
