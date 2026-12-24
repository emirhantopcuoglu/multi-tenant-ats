using Ats.Modules.Interviews.Domain;

namespace Ats.Modules.Interviews.Application.Interviews;

// Why someone was sent out of a call, so their screen can say it.
public enum InterviewRoomRemoval { Cancelled, Rescheduled, Ended, RemovedFromPanel }

// Runs the room checks again for everyone in the call after its interview changed, and sends out at
// once whoever may no longer stay. Call it after the change is saved; it never throws.
public interface IInterviewRoomAccessRecheck
{
    Task RecheckAsync(Interview interview, InterviewRoomRemoval reason);
}
