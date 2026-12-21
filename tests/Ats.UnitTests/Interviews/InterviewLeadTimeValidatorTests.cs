using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Microsoft.Extensions.Options;

namespace Ats.UnitTests.Interviews;

public class InterviewLeadTimeValidatorTests
{
    private static readonly DateTime InTwoMinutes = DateTime.UtcNow.AddMinutes(2);

    [Fact]
    public void ScheduleInterview_rejects_a_slot_inside_the_default_lead()
    {
        var result = ScheduleValidator(new InterviewSchedulingOptions()).Validate(ScheduleCommand(InTwoMinutes));

        Assert.False(result.IsValid);
    }

    [Fact]
    public void ScheduleInterview_follows_a_lowered_lead()
    {
        var result = ScheduleValidator(new InterviewSchedulingOptions { MinimumLeadMinutes = 0 })
            .Validate(ScheduleCommand(InTwoMinutes));

        Assert.True(result.IsValid);
    }

    [Fact]
    public void RescheduleInterview_follows_a_lowered_lead()
    {
        var command = new RescheduleInterviewCommand(Guid.NewGuid(), InTwoMinutes, 30);

        var lowered = new RescheduleInterviewValidator(
            Options.Create(new InterviewSchedulingOptions { MinimumLeadMinutes = 0 })).Validate(command);
        var standard = new RescheduleInterviewValidator(Options.Create(new InterviewSchedulingOptions())).Validate(command);

        Assert.True(lowered.IsValid);
        Assert.False(standard.IsValid);
    }

    private static ScheduleInterviewValidator ScheduleValidator(InterviewSchedulingOptions options) =>
        new(Options.Create(options));

    private static ScheduleInterviewCommand ScheduleCommand(DateTime scheduledAtUtc) =>
        new(Guid.NewGuid(), InterviewType.Technical, scheduledAtUtc, 30, [Guid.NewGuid()], Notes: null);
}
