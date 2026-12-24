using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Microsoft.Extensions.Options;

namespace Ats.UnitTests.Interviews;

public class InterviewPanelValidatorTests
{
    [Fact]
    public void ScheduleInterview_rejects_a_panel_over_the_limit()
    {
        var result = new ScheduleInterviewValidator(Options.Create(new InterviewSchedulingOptions())).Validate(
            ScheduleCommand(Panel(Interview.MaxInterviewers + 1)));

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors,
            e => e.PropertyName == nameof(ScheduleInterviewCommand.InterviewerUserIds));
    }

    [Fact]
    public void ScheduleInterview_accepts_a_full_panel()
    {
        var result = new ScheduleInterviewValidator(Options.Create(new InterviewSchedulingOptions())).Validate(
            ScheduleCommand(Panel(Interview.MaxInterviewers)));

        Assert.True(result.IsValid);
    }

    [Fact]
    public void ReassignInterviewers_rejects_a_panel_over_the_limit()
    {
        var result = new ReassignInterviewersValidator().Validate(
            new ReassignInterviewersCommand(Guid.NewGuid(), Panel(Interview.MaxInterviewers + 1)));

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors,
            e => e.PropertyName == nameof(ReassignInterviewersCommand.InterviewerUserIds));
    }

    [Fact]
    public void ReassignInterviewers_accepts_a_full_panel()
    {
        var result = new ReassignInterviewersValidator().Validate(
            new ReassignInterviewersCommand(Guid.NewGuid(), Panel(Interview.MaxInterviewers)));

        Assert.True(result.IsValid);
    }

    private static Guid[] Panel(int size) => Enumerable.Range(0, size).Select(_ => Guid.NewGuid()).ToArray();

    private static ScheduleInterviewCommand ScheduleCommand(IReadOnlyList<Guid> interviewerUserIds) =>
        new(Guid.NewGuid(), InterviewType.Technical, DateTime.UtcNow.AddDays(1), 30, interviewerUserIds, Notes: null);
}
