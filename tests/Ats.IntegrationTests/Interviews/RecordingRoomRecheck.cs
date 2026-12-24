using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;

namespace Ats.IntegrationTests.Interviews;

// What sending people out does is covered with a real call in the API tests; here only the ask.
internal sealed class RecordingRoomRecheck : IInterviewRoomAccessRecheck
{
    public List<(Guid InterviewId, InterviewRoomRemoval Reason)> Rechecks { get; } = [];

    public Task RecheckAsync(Interview interview, InterviewRoomRemoval reason)
    {
        Rechecks.Add((interview.Id, reason));
        return Task.CompletedTask;
    }
}
