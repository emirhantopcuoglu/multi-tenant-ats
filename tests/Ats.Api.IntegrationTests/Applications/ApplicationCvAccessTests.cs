using System.Net;
using System.Text.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Applications.Application;
using Ats.Modules.Applications.Domain;
using Ats.Modules.Applications.Infrastructure;
using Ats.Modules.Tenants.Domain;
using Ats.Modules.Tenants.Infrastructure;
using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Api.IntegrationTests.Applications;

[Collection(ApiTestCollection.Name)]
public sealed class ApplicationCvAccessTests
{
    private readonly AtsApiFactory _factory;

    public ApplicationCvAccessTests(AtsApiFactory factory) => _factory = factory;

    [Theory]
    [InlineData("cv-download-url")]
    [InlineData("cv-parse-result")]
    public async Task a_withdrawn_application_should_not_give_out_the_cv_or_what_was_read_from_it(string resource)
    {
        var tenantId = Guid.NewGuid();
        var applicationId = await SeedApplicationAsync(tenantId, application => application.Withdraw());
        var (company, _) = await _factory.CreateCompanyClientAsync(Roles.Recruiter, tenantId);

        using var response = await company.GetAsync($"/api/v1/applications/{applicationId}/{resource}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("application.cv_not_shared", body.RootElement.GetProperty("code").GetString());
        Assert.Null(await FirstCvDownloadedAtAsync(tenantId, applicationId));
    }

    [Theory]
    [InlineData("cv-download-url")]
    [InlineData("cv-parse-result")]
    public async Task a_rejected_application_should_still_give_out_the_cv_and_its_analysis(string resource)
    {
        var tenantId = Guid.NewGuid();
        var applicationId = await SeedApplicationAsync(
            tenantId, application => application.Reject("Not a fit", Guid.NewGuid()));
        var (company, _) = await _factory.CreateCompanyClientAsync(Roles.Recruiter, tenantId);

        using var response = await company.GetAsync($"/api/v1/applications/{applicationId}/{resource}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private async Task<Guid> SeedApplicationAsync(Guid tenantId, Action<Application> close)
    {
        using var scope = TenantScope(tenantId);
        var candidate = Candidate.Create($"aday-{Guid.NewGuid():N}@example.test", "Jane", "Doe");
        var application = Application.Create(
            Guid.NewGuid(), candidate.Id, Guid.NewGuid(), Guid.NewGuid(), $"{tenantId}/{candidate.Id}/cv.pdf");
        close(application);
        var db = scope.ServiceProvider.GetRequiredService<ApplicationsDbContext>();
        db.Candidates.Add(candidate);
        db.Applications.Add(application);
        await db.SaveChangesAsync();

        var parseResult = new CvParseResult(["C#"], 5, [], [], CvJobFitRating.Strong, "Fits well.", ["C#"], []);
        await scope.ServiceProvider.GetRequiredService<ICvParseResultRepository>()
            .SaveAsync(tenantId, application.Id, parseResult, DateTime.UtcNow);
        return application.Id;
    }

    private async Task<DateTime?> FirstCvDownloadedAtAsync(Guid tenantId, Guid applicationId)
    {
        using var scope = TenantScope(tenantId);
        var db = scope.ServiceProvider.GetRequiredService<ApplicationsDbContext>();
        return await db.Applications
            .Where(a => a.Id == applicationId).Select(a => a.FirstCvDownloadedAtUtc).SingleAsync();
    }

    private IServiceScope TenantScope(Guid tenantId)
    {
        var scope = _factory.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId, "cv-access-tests");
        return scope;
    }
}
