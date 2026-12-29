using Ats.IntegrationTests.Shared;
using Ats.Modules.Jobs.Application.Jobs;
using Ats.Modules.Jobs.Domain;
using Ats.Modules.Jobs.Infrastructure;

namespace Ats.IntegrationTests.Jobs;

[Collection("Integration")]
public sealed class ListPublicJobsHandlerTests
{
    private readonly PostgresContainerFixture _fixture;

    public ListPublicJobsHandlerTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_list_only_published_jobs_with_their_publish_date()
    {
        // Arrange
        var tenant = new FixedTenant(Guid.NewGuid());
        await using var db = new JobsDbContext(
            PostgresContainerFixture.BuildJobsOptions(_fixture.ConnectionString, tenant), tenant);
        var published = NewJob("Backend Developer");
        published.Publish();
        db.Jobs.AddRange(published, NewJob("Still a draft"));
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        // Act
        var result = await new ListPublicJobsHandler(db).Handle(new ListPublicJobsQuery(), CancellationToken.None);

        // Assert
        var job = Assert.Single(result.Value.Items);
        Assert.Equal("Backend Developer", job.Title);
        Assert.NotNull(job.PublishedAtUtc);
        Assert.Equal(published.PublishedAtUtc!.Value, job.PublishedAtUtc.Value, TimeSpan.FromMilliseconds(1));
    }

    private static Job NewJob(string title) => Job.Create(
        title, "Description", "Engineering", "İstanbul", "Türkiye",
        EmploymentType.FullTime, ExperienceLevel.Mid, WorkArrangement.Hybrid, salaryRange: null, createdBy: Guid.NewGuid());
}
