using Ats.IntegrationTests.Interviews;
using Ats.IntegrationTests.Shared;
using Ats.Modules.Jobs.Application.Jobs;
using Ats.Modules.Jobs.Domain;
using Ats.Modules.Jobs.Infrastructure;
using Ats.Shared.Kernel;

namespace Ats.IntegrationTests.Jobs;

// Integration, not unit: the list is a text[] column of enum names, which only Postgres can prove.
[Collection("Integration")]
public sealed class JobBenefitsPersistenceTests
{
    private readonly PostgresContainerFixture _fixture;

    public JobBenefitsPersistenceTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_store_the_benefits_and_read_them_back_in_list_order()
    {
        // Arrange
        var tenant = new FixedTenant(Guid.NewGuid());

        // Act
        var jobId = await CreateAsync(tenant, [JobBenefit.StockOptions, JobBenefit.MealCard]);

        // Assert
        Assert.Equal([JobBenefit.MealCard, JobBenefit.StockOptions], (await GetAsync(tenant, jobId)).Benefits);
    }

    [Fact]
    public async Task an_edit_without_benefits_should_keep_them_and_an_empty_list_should_clear_them()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var jobId = await CreateAsync(tenant, [JobBenefit.Cafeteria]);

        Assert.True((await UpdateAsync(tenant, jobId, benefits: null)).IsSuccess);
        Assert.Equal([JobBenefit.Cafeteria], (await GetAsync(tenant, jobId)).Benefits);

        Assert.True((await UpdateAsync(tenant, jobId, benefits: [])).IsSuccess);
        Assert.Empty((await GetAsync(tenant, jobId)).Benefits);
    }

    [Fact]
    public async Task the_public_page_should_list_the_benefits()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var jobId = await CreateAsync(tenant, [JobBenefit.BirthdayLeave]);
        string slug;
        await using (var db = NewDb(tenant))
        {
            var job = await db.Jobs.FindAsync(jobId);
            job!.Publish();
            await db.SaveChangesAsync();
            slug = job.Slug;
        }

        await using var readDb = NewDb(tenant);
        var result = await new GetPublicJobBySlugHandler(readDb, new FakeApplicationDirectory(null))
            .Handle(new GetPublicJobBySlugQuery(slug), CancellationToken.None);

        Assert.Equal([JobBenefit.BirthdayLeave], result.Value.Benefits);
    }

    private async Task<Guid> CreateAsync(FixedTenant tenant, IReadOnlyList<JobBenefit> benefits)
    {
        await using var db = NewDb(tenant);
        var result = await new CreateJobHandler(db).Handle(
            new CreateJobCommand(
                "QA Engineer", "Test the product", "Engineering", "Ankara", "Turkey",
                EmploymentType.FullTime, ExperienceLevel.Mid, WorkArrangement.Hybrid,
                null, null, null, Guid.NewGuid(), benefits),
            CancellationToken.None);
        return result.Value;
    }

    private async Task<Result<bool>> UpdateAsync(
        FixedTenant tenant, Guid jobId, IReadOnlyList<JobBenefit>? benefits)
    {
        var version = (await GetAsync(tenant, jobId)).Version;
        await using var db = NewDb(tenant);
        return await new UpdateJobHandler(db).Handle(
            new UpdateJobCommand(
                jobId, "QA Engineer", "Test the product", "Engineering", "Ankara", "Turkey",
                EmploymentType.FullTime, ExperienceLevel.Mid, WorkArrangement.Hybrid,
                null, null, null, version, benefits),
            CancellationToken.None);
    }

    private async Task<JobDetailDto> GetAsync(FixedTenant tenant, Guid jobId)
    {
        await using var db = NewDb(tenant);
        return (await new GetJobByIdHandler(db).Handle(new GetJobByIdQuery(jobId), CancellationToken.None)).Value;
    }

    private JobsDbContext NewDb(FixedTenant tenant) =>
        new(PostgresContainerFixture.BuildJobsOptions(_fixture.ConnectionString, tenant), tenant);
}
