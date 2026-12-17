using Ats.Shared.Kernel;

namespace Ats.Modules.Interviews.Application.Interviews;

public sealed record InterviewRoomTicketDto(string Ticket);

public sealed record IssueInterviewRoomTicketCommand(string RoomToken, InterviewRoomCaller Caller)
    : ICommand<InterviewRoomTicketDto>;

public sealed class IssueInterviewRoomTicketHandler
    : ICommandHandler<IssueInterviewRoomTicketCommand, InterviewRoomTicketDto>
{
    private readonly InterviewRoomAccessLoader _loader;
    private readonly IInterviewRoomTicketStore _tickets;

    public IssueInterviewRoomTicketHandler(InterviewRoomAccessLoader loader, IInterviewRoomTicketStore tickets)
    {
        _loader = loader;
        _tickets = tickets;
    }

    public async Task<Result<InterviewRoomTicketDto>> Handle(
        IssueInterviewRoomTicketCommand command, CancellationToken ct)
    {
        var facts = await _loader.LoadAsync(command.RoomToken, command.Caller, ct);
        if (facts is null)
            return Result.Failure<InterviewRoomTicketDto>(InterviewErrors.NotFound);

        var decision = InterviewRoomAccess.Evaluate(command.Caller, facts, DateTime.UtcNow);
        if (!decision.HasAccess)
            return Result.Failure<InterviewRoomTicketDto>(InterviewErrors.NotFound);

        if (decision.State != InterviewRoomState.Open)
            return Result.Failure<InterviewRoomTicketDto>(InterviewErrors.RoomNotOpen);

        var ticket = await _tickets.IssueAsync(new InterviewRoomTicketClaims(command.RoomToken, command.Caller));
        return ticket is null
            ? Result.Failure<InterviewRoomTicketDto>(InterviewErrors.RoomTicketUnavailable)
            : Result.Success(new InterviewRoomTicketDto(ticket));
    }
}
