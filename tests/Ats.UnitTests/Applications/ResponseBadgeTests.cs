using Ats.Modules.Applications.Application.Applications;

namespace Ats.UnitTests.Applications;

public sealed class ResponseBadgeTests
{
    [Theory]
    [InlineData(20, 15)]
    [InlineData(21, 16)]
    [InlineData(40, 40)]
    public void Evaluate_should_give_the_badge_at_75_percent_or_more(int counted, int answered)
    {
        Assert.Equal(ResponseBadgeState.Earned, ResponseBadge.Evaluate(counted, answered));
    }

    // 15 of 21 is 71%; 14 of 20 is 70%.
    [Theory]
    [InlineData(20, 14)]
    [InlineData(21, 15)]
    [InlineData(100, 74)]
    public void Evaluate_should_not_give_the_badge_below_75_percent(int counted, int answered)
    {
        Assert.Equal(ResponseBadgeState.BelowTarget, ResponseBadge.Evaluate(counted, answered));
    }

    [Theory]
    [InlineData(0, 0)]
    [InlineData(19, 19)]
    public void Evaluate_should_wait_for_20_counted_applications_however_many_are_answered(int counted, int answered)
    {
        Assert.Equal(ResponseBadgeState.NotEnoughApplications, ResponseBadge.Evaluate(counted, answered));
    }
}
