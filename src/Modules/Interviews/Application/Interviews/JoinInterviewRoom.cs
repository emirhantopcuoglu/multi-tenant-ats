using Ats.Shared.Kernel;

namespace Ats.Modules.Interviews.Application.Interviews;

public sealed record InterviewRoomDto(
    Guid InterviewId,
    string JobTitle,
    string Type,
    DateTime ScheduledAtUtc,
    int DurationMinutes,
    string State,
    DateTime OpensAtUtc,
    bool CanEndForEveryone);

public sealed record JoinInterviewRoomQuery(string RoomToken, InterviewRoomCaller Caller)
    : IQuery<InterviewRoomDto>;

public sealed class JoinInterviewRoomHandler : IQueryHandler<JoinInterviewRoomQuery, InterviewRoomDto>
{
    private readonly InterviewRoomAccessLoader _loader;

    public JoinInterviewRoomHandler(InterviewRoomAccessLoader loader) => _loader = loader;

    public async Task<Result<InterviewRoomDto>> Handle(JoinInterviewRoomQuery query, CancellationToken ct)
    {
        var facts = await _loader.LoadAsync(query.RoomToken, query.Caller, ct);
        if (facts is null)
            return Result.Failure<InterviewRoomDto>(InterviewErrors.NotFound);

        var decision = InterviewRoomAccess.Evaluate(query.Caller, facts, DateTime.UtcNow);
        if (!decision.HasAccess)
            // Same answer as a bad token, so it doesn't reveal who the participants are.
            return Result.Failure<InterviewRoomDto>(InterviewErrors.NotFound);

        var interview = facts.Interview;
        return Result.Success(new InterviewRoomDto(
            interview.Id, facts.Application.JobTitle, interview.Type.ToString(), interview.ScheduledAtUtc,
            interview.DurationMinutes, decision.State.ToString(), interview.RoomOpensAtUtc,
            InterviewRoomAccess.CanEndForEveryone(query.Caller)));
    }
}
