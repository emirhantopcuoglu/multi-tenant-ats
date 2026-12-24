using Ats.Shared.Kernel;

namespace Ats.Modules.Interviews.Application.Interviews;

public sealed record IssueInterviewRoomNetworkCheckCommand(string RoomToken, InterviewRoomCaller Caller)
    : ICommand<InterviewRoomRelayCredential>;

// A relay credential for the lobby's connection test. It takes no seat and works only for the test's
// few seconds, so it is also handed out before the room opens.
public sealed class IssueInterviewRoomNetworkCheckHandler
    : ICommandHandler<IssueInterviewRoomNetworkCheckCommand, InterviewRoomRelayCredential>
{
    // Enough to sign in to the relay and close again, which also frees the relay's slot.
    public static readonly TimeSpan CredentialLifetime = TimeSpan.FromSeconds(60);

    private readonly InterviewRoomAccessLoader _loader;
    private readonly IInterviewRoomRelayCredentials _relay;

    public IssueInterviewRoomNetworkCheckHandler(
        InterviewRoomAccessLoader loader, IInterviewRoomRelayCredentials relay)
    {
        _loader = loader;
        _relay = relay;
    }

    public async Task<Result<InterviewRoomRelayCredential>> Handle(
        IssueInterviewRoomNetworkCheckCommand command, CancellationToken ct)
    {
        var facts = await _loader.LoadAsync(command.RoomToken, command.Caller, ct);
        if (facts is null)
            return Result.Failure<InterviewRoomRelayCredential>(InterviewErrors.NotFound);

        var nowUtc = DateTime.UtcNow;
        var decision = InterviewRoomAccess.Evaluate(command.Caller, facts, nowUtc);
        if (!decision.HasAccess)
            return Result.Failure<InterviewRoomRelayCredential>(InterviewErrors.NotFound);

        if (decision.State is not (InterviewRoomState.TooEarly or InterviewRoomState.Open))
            return Result.Failure<InterviewRoomRelayCredential>(InterviewErrors.RoomNotOpen);

        return Result.Success(_relay.Issue(command.Caller, facts.Interview.Id, nowUtc + CredentialLifetime));
    }
}
