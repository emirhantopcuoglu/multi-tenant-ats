using Ats.IntegrationTests.Shared;
using Ats.Modules.Jobs.Application.Jobs;
using Ats.Modules.Jobs.Domain;
using Ats.Modules.Jobs.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Ats.IntegrationTests.Jobs;

// The job sees every tenant in the shared database, so the assertions only look at this test's own rows.
[Collection("Integration")]
public sealed class JobExpiryJobTests
{
    private readonly PostgresContainerFixture _fixture;

    public JobExpiryJobTests(PostgresContainerFixture fixture) => _fixture = fixture;

    [Fact]
    public async Task should_close_the_published_jobs_past_their_expiry_in_every_tenant()
    {
        var firstTenant = new FixedTenant(Guid.NewGuid());
        var secondTenant = new FixedTenant(Guid.NewGuid());
        var expired = await SeedPublishedAsync(firstTenant, expiresInDays: -1);
        var expiredElsewhere = await SeedPublishedAsync(secondTenant, expiresInDays: -2);
        var stillOpen = await SeedPublishedAsync(firstTenant, expiresInDays: 3);

        await RunJobAsync();

        var job = await LoadAsync(expired);
        Assert.Equal(JobStatus.Closed, job.Status);
        Assert.Equal(JobCloseReason.Expired, job.CloseReason);
        Assert.Equal(job.ExpiresAtUtc, job.ClosedAtUtc);
        Assert.Equal(JobStatus.Closed, (await LoadAsync(expiredElsewhere)).Status);
        Assert.Equal(JobStatus.Published, (await LoadAsync(stillOpen)).Status);
    }

    [Fact]
    public async Task an_expired_job_should_be_republished_once_through_the_handler()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var jobId = await SeedPublishedAsync(tenant, expiresInDays: -1);
        await RunJobAsync();

        await using (var db = NewDb(tenant))
        {
            var result = await new RepublishJobHandler(db).Handle(new RepublishJobCommand(jobId), CancellationToken.None);
            Assert.True(result.IsSuccess);
        }

        var job = await LoadAsync(jobId);
        Assert.Equal(JobStatus.Published, job.Status);
        Assert.True(job.ExpiresAtUtc > DateTime.UtcNow.AddDays(Job.PublicationDays - 1));
    }

    private async Task RunJobAsync()
    {
        await using var db = NewDb(new FixedTenant(null));
        await new JobExpiryJob(db, NullLogger<JobExpiryJob>.Instance).ExpireDueJobsAsync();
    }

    // Published now, then dated: the domain always stamps the current time.
    private async Task<Guid> SeedPublishedAsync(FixedTenant tenant, int expiresInDays)
    {
        var job = Job.Create(
            "Data Engineer", "Own the pipelines", "Data", "Ankara", "Turkey",
            EmploymentType.FullTime, ExperienceLevel.Mid, WorkArrangement.OnSite, null, Guid.NewGuid());
        job.Publish();
        await using (var db = NewDb(tenant))
        {
            db.Jobs.Add(job);
            await db.SaveChangesAsync();
        }

        var expiresAtUtc = DateTime.UtcNow.AddDays(expiresInDays);
        await using var plainDb = NewDb(new FixedTenant(null));
        await plainDb.Jobs.IgnoreQueryFilters()
            .Where(j => j.Id == job.Id)
            .ExecuteUpdateAsync(set => set.SetProperty(j => j.ExpiresAtUtc, expiresAtUtc));
        return job.Id;
    }

    private async Task<Job> LoadAsync(Guid jobId)
    {
        await using var db = NewDb(new FixedTenant(null));
        return await db.Jobs.IgnoreQueryFilters().AsNoTracking().SingleAsync(j => j.Id == jobId);
    }

    private JobsDbContext NewDb(FixedTenant tenant) =>
        new(PostgresContainerFixture.BuildJobsOptions(_fixture.ConnectionString, tenant), tenant);
}
