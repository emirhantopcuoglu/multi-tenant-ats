using Ats.Modules.Interviews.Domain;

namespace Ats.Modules.Interviews.Application.Interviews;

public sealed class InterviewSchedulingOptions
{
    public const string SectionName = "InterviewScheduling";

    // The end-to-end tests set 0, so they can book a room that opens at once.
    public int MinimumLeadMinutes { get; init; } = Interview.DefaultMinimumLeadMinutes;
}
