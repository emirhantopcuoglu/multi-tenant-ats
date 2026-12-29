using Ats.Modules.Jobs.Application.Jobs;
using Ats.Modules.Jobs.Domain;
using Ats.Shared.Kernel;

namespace Ats.UnitTests.Jobs;

public class JobBenefitsTests
{
    [Fact]
    public void Benefits_should_be_kept_once_each_in_the_list_order()
    {
        var job = NewJob();

        job.ReplaceBenefits([Benefit.Bonus, Benefit.PrivateHealthInsurance, Benefit.Bonus]);

        Assert.Equal([Benefit.PrivateHealthInsurance, Benefit.Bonus], job.Benefits);
    }

    [Fact]
    public void An_empty_list_should_remove_them_all()
    {
        var job = NewJob();
        job.ReplaceBenefits([Benefit.MealCard]);

        job.ReplaceBenefits([]);

        Assert.Empty(job.Benefits);
    }

    [Fact]
    public void An_archived_job_should_refuse_new_benefits()
    {
        var job = NewJob();
        job.Archive();

        Assert.Throws<InvalidOperationException>(() => job.ReplaceBenefits([Benefit.MealCard]));
    }

    [Fact]
    public void An_unknown_benefit_should_be_refused()
    {
        var job = NewJob();

        Assert.Throws<ArgumentException>(() => job.ReplaceBenefits([(Benefit)99]));
    }

    [Fact]
    public void The_create_validator_should_refuse_an_unknown_benefit()
    {
        var result = new CreateJobValidator().Validate(new CreateJobCommand(
            "Staff Engineer", "Lead the platform team", "Engineering", "İstanbul", "Türkiye",
            EmploymentType.FullTime, ExperienceLevel.Lead, WorkArrangement.Remote,
            null, null, null, Guid.NewGuid(), [Benefit.MealCard, (Benefit)99]));

        Assert.False(result.IsValid);
    }

    private static Job NewJob() =>
        Job.Create(
            "Staff Engineer", "Lead the platform team", "Engineering", "İstanbul", "Türkiye",
            EmploymentType.FullTime, ExperienceLevel.Lead, WorkArrangement.Remote, null, Guid.NewGuid());
}
