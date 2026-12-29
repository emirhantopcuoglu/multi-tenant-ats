using Ats.IntegrationTests.Interviews;
using Ats.IntegrationTests.Shared;
using Ats.Modules.Jobs.Application;
using Ats.Modules.Jobs.Application.Jobs;
using Ats.Modules.Jobs.Domain;
using Ats.Modules.Jobs.Infrastructure;
using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;

namespace Ats.IntegrationTests.Jobs;

[Collection("Integration")]
public sealed class GetPublicJobBySlugHandlerTests
{
    private readonly PostgresContainerFixture _fixture;

    public GetPublicJobBySlugHandlerTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_return_published_job_with_description_and_salary_by_slug()
    {
        // Arrange: a published job carrying a salary range
        var tenant = new FixedTenant(Guid.NewGuid());
        await using var writeDb = new JobsDbContext(
            PostgresContainerFixture.BuildJobsOptions(_fixture.ConnectionString, tenant), tenant);

        var job = Job.Create(
            "Staff Engineer", "Lead the platform team", "Engineering", "Remote", null,
            EmploymentType.FullTime, ExperienceLevel.Lead, WorkArrangement.Remote,
            new SalaryRange(120000m, 160000m, "usd"), Guid.NewGuid());
        job.Publish();
        writeDb.Jobs.Add(job);
        await writeDb.SaveChangesAsync();

        // Act: read it back through the public handler by slug
        await using var readDb = new JobsDbContext(
            PostgresContainerFixture.BuildJobsOptions(_fixture.ConnectionString, tenant), tenant);
        var result = await new GetPublicJobBySlugHandler(readDb, new FakeApplicationDirectory(null))
            .Handle(new GetPublicJobBySlugQuery(job.Slug), CancellationToken.None);

        // Assert: the public detail exposes the full content the careers page renders
        Assert.True(result.IsSuccess);
        Assert.Equal(job.Slug, result.Value.Slug);
        Assert.Equal("Lead the platform team", result.Value.Description);
        Assert.Equal(120000m, result.Value.SalaryMin);
        Assert.Equal("USD", result.Value.SalaryCurrency);
        Assert.NotNull(result.Value.PublishedAtUtc);
    }

    [Fact]
    public async Task should_return_not_found_for_a_draft_job()
    {
        // Arrange: a job left in Draft (never published) must stay invisible to the public
        var tenant = new FixedTenant(Guid.NewGuid());
        await using var writeDb = new JobsDbContext(
            PostgresContainerFixture.BuildJobsOptions(_fixture.ConnectionString, tenant), tenant);

        var job = Job.Create(
            "Secret Role", "Not announced yet", "People", "İstanbul", "Türkiye",
            EmploymentType.FullTime, ExperienceLevel.Mid, WorkArrangement.OnSite, salaryRange: null, createdBy: Guid.NewGuid());
        writeDb.Jobs.Add(job);
        await writeDb.SaveChangesAsync();

        // Act
        await using var readDb = new JobsDbContext(
            PostgresContainerFixture.BuildJobsOptions(_fixture.ConnectionString, tenant), tenant);
        var result = await new GetPublicJobBySlugHandler(readDb, new FakeApplicationDirectory(null))
            .Handle(new GetPublicJobBySlugQuery(job.Slug), CancellationToken.None);

        // Assert: a draft reads as not found, never as an empty-but-200 leak
        Assert.False(result.IsSuccess);
        Assert.Equal(JobErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task should_show_how_many_applications_the_job_received()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var job = await SaveAsync(tenant, job => job.Publish());
        var applications = new FakeApplicationDirectory(null);
        applications.ApplicationCountsByJob[job.Id] = 12;

        var result = await GetPublicAsync(tenant, job.Slug, applications);

        Assert.Equal(12, result.Value.ApplicationCount);
    }

    [Fact]
    public async Task should_show_zero_for_a_job_with_no_applications()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var job = await SaveAsync(tenant, job => job.Publish());

        var result = await GetPublicAsync(tenant, job.Slug);

        Assert.Equal(0, result.Value.ApplicationCount);
    }

    [Fact]
    public async Task should_return_a_closed_job_without_saying_why_it_closed()
    {
        // Arrange
        var tenant = new FixedTenant(Guid.NewGuid());
        var job = await SaveAsync(tenant, job => { job.Publish(); job.Close(JobCloseReason.Cancelled); });

        // Act
        var result = await GetPublicAsync(tenant, job.Slug);

        // Assert: candidates who applied can still open it
        Assert.True(result.IsSuccess);
        Assert.Equal(nameof(JobStatus.Closed), result.Value.Status);
        Assert.Null(result.Value.CloseReason);
        Assert.False(result.Value.CanBeRepublished);
    }

    [Theory]
    [InlineData(6, true)]
    [InlineData(8, false)]
    public async Task should_show_a_closed_job_for_a_week_only(int closedDaysAgo, bool expectedVisible)
    {
        // Arrange
        var tenant = new FixedTenant(Guid.NewGuid());
        var job = await SaveAsync(tenant, job => { job.Publish(); job.Close(JobCloseReason.Filled); });
        await using (var db = NewDb(tenant))
        {
            await db.Jobs
                .Where(j => j.Id == job.Id)
                .ExecuteUpdateAsync(set => set.SetProperty(j => j.ClosedAtUtc, DateTime.UtcNow.AddDays(-closedDaysAgo)));
        }

        // Act
        var result = await GetPublicAsync(tenant, job.Slug);

        // Assert
        Assert.Equal(expectedVisible, result.IsSuccess);
    }

    [Fact]
    public async Task should_return_not_found_for_an_archived_job()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var job = await SaveAsync(tenant, job => { job.Publish(); job.Archive(); });

        var result = await GetPublicAsync(tenant, job.Slug);

        Assert.False(result.IsSuccess);
        Assert.Equal(JobErrors.NotFound.Code, result.Error.Code);
    }

    [Fact]
    public async Task should_keep_a_closed_job_out_of_the_lookup_that_applying_uses()
    {
        // The page shows a closed job; applying must still find nothing.
        var tenant = new FixedTenant(Guid.NewGuid());
        var job = await SaveAsync(tenant, job => { job.Publish(); job.Close(JobCloseReason.Filled); });

        await using var readDb = NewDb(tenant);
        var published = await new JobDirectory(readDb).GetPublishedJobBySlugAsync(job.Slug);

        Assert.Null(published);
    }

    private async Task<Job> SaveAsync(FixedTenant tenant, Action<Job> lifecycle)
    {
        var job = Job.Create(
            "Data Analyst", "Work with data", "Data", "Ankara", "Türkiye",
            EmploymentType.FullTime, ExperienceLevel.Mid, WorkArrangement.OnSite, salaryRange: null, createdBy: Guid.NewGuid());
        lifecycle(job);

        await using var db = NewDb(tenant);
        db.Jobs.Add(job);
        await db.SaveChangesAsync();
        return job;
    }

    private async Task<Result<PublicJobDetailDto>> GetPublicAsync(
        FixedTenant tenant, string slug, FakeApplicationDirectory? applications = null)
    {
        await using var readDb = NewDb(tenant);
        return await new GetPublicJobBySlugHandler(readDb, applications ?? new FakeApplicationDirectory(null))
            .Handle(new GetPublicJobBySlugQuery(slug), CancellationToken.None);
    }

    private JobsDbContext NewDb(FixedTenant tenant) =>
        new(PostgresContainerFixture.BuildJobsOptions(_fixture.ConnectionString, tenant), tenant);
}
