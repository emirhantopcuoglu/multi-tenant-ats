using System.Net;
using System.Net.Http.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Jobs.Domain;
using Ats.Modules.Jobs.Infrastructure;
using Ats.Modules.Tenants.Domain;
using Ats.Modules.Tenants.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Api.IntegrationTests.Jobs;

[Collection(ApiTestCollection.Name)]
public sealed class JobCloseTests
{
    private readonly AtsApiFactory _factory;

    public JobCloseTests(AtsApiFactory factory) => _factory = factory;

    // A missing enum field binds to its first value, which would record every such close as "Filled".
    [Fact]
    public async Task closing_without_a_reason_should_be_refused()
    {
        var tenantId = Guid.NewGuid();
        var (client, _) = await _factory.CreateCompanyClientAsync(Roles.Admin, tenantId);
        var jobId = await SeedPublishedJobAsync(tenantId);

        using var response = await client.PostAsJsonAsync($"/api/v1/jobs/{jobId}/close", new { });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(JobStatus.Published, (await LoadAsync(tenantId, jobId)).Status);
    }

    [Fact]
    public async Task closing_should_record_the_reason()
    {
        var tenantId = Guid.NewGuid();
        var (client, _) = await _factory.CreateCompanyClientAsync(Roles.Admin, tenantId);
        var jobId = await SeedPublishedJobAsync(tenantId);

        using var response = await client.PostAsJsonAsync($"/api/v1/jobs/{jobId}/close", new { reason = "Cancelled" });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(JobCloseReason.Cancelled, (await LoadAsync(tenantId, jobId)).CloseReason);
    }

    private async Task<Guid> SeedPublishedJobAsync(Guid tenantId)
    {
        using var scope = TenantScope(tenantId);
        var job = Job.Create(
            "Frontend Developer", "Build the candidate portal", "Engineering", "İzmir", "Türkiye",
            EmploymentType.FullTime, ExperienceLevel.Mid, WorkArrangement.Remote, null, Guid.NewGuid());
        job.Publish();
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();
        db.Jobs.Add(job);
        await db.SaveChangesAsync();
        return job.Id;
    }

    private async Task<Job> LoadAsync(Guid tenantId, Guid jobId)
    {
        using var scope = TenantScope(tenantId);
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();
        return await db.Jobs.AsNoTracking().SingleAsync(j => j.Id == jobId);
    }

    private IServiceScope TenantScope(Guid tenantId)
    {
        var scope = _factory.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId, "job-close-tests");
        return scope;
    }
}
