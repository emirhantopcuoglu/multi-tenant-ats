using Ats.Shared.Kernel;

namespace Ats.Modules.Interviews.Application.Interviews;

public sealed record InterviewRoomTicketDto(string Ticket);

public sealed record IssueInterviewRoomTicketCommand(string RoomToken, InterviewRoomCaller Caller)
    : ICommand<InterviewRoomTicketDto>;

public sealed class IssueInterviewRoomTicketHandler
    : ICommandHandler<IssueInterviewRoomTicketCommand, InterviewRoomTicketDto>
{
    private readonly InterviewRoomAccessLoader _loader;
    private readonly InterviewRoomSeats _seats;
    private readonly IInterviewRoomTicketStore _tickets;

    public IssueInterviewRoomTicketHandler(
        InterviewRoomAccessLoader loader, InterviewRoomSeats seats, IInterviewRoomTicketStore tickets)
    {
        _loader = loader;
        _seats = seats;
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

        var admission = _seats.CanTake(facts.Interview.Id, command.Caller, decision);
        if (admission.IsFailure)
            return Result.Failure<InterviewRoomTicketDto>(admission.Error);

        var ticket = await _tickets.IssueAsync(new InterviewRoomTicketClaims(command.RoomToken, command.Caller));
        return ticket is null
            ? Result.Failure<InterviewRoomTicketDto>(InterviewErrors.RoomTicketUnavailable)
            : Result.Success(new InterviewRoomTicketDto(ticket));
    }
}
