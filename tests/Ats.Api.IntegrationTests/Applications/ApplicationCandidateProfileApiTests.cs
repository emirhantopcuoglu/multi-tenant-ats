using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Applications.Domain;
using Ats.Modules.Applications.Infrastructure;
using Ats.Modules.CandidateAccounts.Infrastructure;
using Ats.Modules.Tenants.Domain;
using Ats.Modules.Tenants.Infrastructure;
using Ats.Shared.Contracts.Notifications;
using MassTransit.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Api.IntegrationTests.Applications;

[Collection(ApiTestCollection.Name)]
public sealed class ApplicationCandidateProfileApiTests
{
    private const string CoverLetter = "Ekipte veri hatlarını sahiplenmek ve ürünle birlikte büyümek isterim.";

    private readonly AtsApiFactory _factory;

    public ApplicationCandidateProfileApiTests(AtsApiFactory factory) => _factory = factory;

    [Fact]
    public async Task the_company_should_see_the_age_and_entries_but_not_the_birth_date_or_letter()
    {
        var tenantId = Guid.NewGuid();
        var (candidate, accountId) = await _factory.CreateCandidateClientAsync();
        await FillProfileAsync(candidate);
        var applicationId = await ApplyAsync(tenantId, accountId);
        var (company, _) = await _factory.CreateCompanyClientAsync(Roles.ReadOnly, tenantId);

        using var profile = await ReadAsync(await company.GetAsync(Url(applicationId)));

        var root = profile.RootElement;
        Assert.Equal(30, root.GetProperty("age").GetInt32());
        Assert.Equal("Completed", root.GetProperty("militaryStatus").GetString());
        Assert.Equal(["B"], root.GetProperty("drivingLicenses").EnumerateArray().Select(l => l.GetString()));
        var experience = Assert.Single(root.GetProperty("experiences").EnumerateArray());
        Assert.Equal("Kumsal Lojistik", experience.GetProperty("company").GetString());
        Assert.False(root.TryGetProperty("birthDate", out _));
        Assert.False(root.TryGetProperty("coverLetter", out _));
        Assert.False(root.TryGetProperty("email", out _));
        Assert.False(root.TryGetProperty("phoneNumber", out _));
    }

    [Fact]
    public async Task two_views_on_one_day_should_notify_once_and_count_one_day()
    {
        var tenantId = Guid.NewGuid();
        var (candidate, accountId) = await _factory.CreateCandidateClientAsync();
        var applicationId = await ApplyAsync(tenantId, accountId);
        var (company, _) = await _factory.CreateCompanyClientAsync(Roles.Recruiter, tenantId);

        (await ReadAsync(await company.GetAsync(Url(applicationId)))).Dispose();
        (await ReadAsync(await company.GetAsync(Url(applicationId)))).Dispose();

        using var activities = await ReadAsync(await company.GetAsync($"/api/v1/applications/{applicationId}/activities"));
        Assert.Single(
            activities.RootElement.GetProperty("items").EnumerateArray(),
            a => a.GetProperty("activityType").GetString() == "ProfileViewed");

        var harness = _factory.Services.GetRequiredService<ITestHarness>();
        Assert.True(await harness.Consumed.Any<ApplicationProfileViewedIntegrationEvent>(
            message => message.Context.Message.ApplicationId == applicationId));
        using var notifications = await ReadAsync(await candidate.GetAsync("/api/v1/candidate/notifications"));
        Assert.Single(
            notifications.RootElement.GetProperty("items").EnumerateArray(),
            n => n.GetProperty("type").GetString() == "ApplicationProfileViewed");

        // KVKK: the candidate can see when and how often the company opened their profile.
        using var export = await ReadAsync(await candidate.GetAsync("/api/v1/candidate/account/export"));
        var exported = Assert.Single(export.RootElement.GetProperty("applications").EnumerateArray());
        Assert.Equal(JsonValueKind.String, exported.GetProperty("firstProfileViewedAtUtc").ValueKind);
        Assert.Equal(1, exported.GetProperty("profileViewDayCount").GetInt32());
        Assert.Equal(
            exported.GetProperty("lastProfileViewedAtUtc").GetDateTime(),
            exported.GetProperty("lastCompanyActivityAtUtc").GetDateTime());
    }

    [Fact]
    public async Task a_withdrawn_application_should_not_show_the_profile_or_record_a_view()
    {
        var tenantId = Guid.NewGuid();
        var (_, accountId) = await _factory.CreateCandidateClientAsync();
        var applicationId = await ApplyAsync(tenantId, accountId, application => application.Withdraw());
        var (company, _) = await _factory.CreateCompanyClientAsync(Roles.Recruiter, tenantId);

        using var response = await company.GetAsync(Url(applicationId));

        await AssertNotFoundAsync(response, "application.profile_not_shared");
        Assert.Null(await FirstProfileViewedAtAsync(tenantId, applicationId));
    }

    [Fact]
    public async Task an_account_being_deleted_should_not_show_the_profile()
    {
        var tenantId = Guid.NewGuid();
        var (_, accountId) = await _factory.CreateCandidateClientAsync();
        var applicationId = await ApplyAsync(tenantId, accountId);
        await RequestDeletionAsync(accountId);
        var (company, _) = await _factory.CreateCompanyClientAsync(Roles.Recruiter, tenantId);

        using var response = await company.GetAsync(Url(applicationId));

        await AssertNotFoundAsync(response, "application.profile_not_shared");
    }

    [Fact]
    public async Task another_company_should_not_find_the_application()
    {
        var (_, accountId) = await _factory.CreateCandidateClientAsync();
        var applicationId = await ApplyAsync(Guid.NewGuid(), accountId);
        var (otherCompany, _) = await _factory.CreateCompanyClientAsync(Roles.Admin, Guid.NewGuid());

        using var response = await otherCompany.GetAsync(Url(applicationId));

        await AssertNotFoundAsync(response, "application.not_found");
    }

    private static string Url(Guid applicationId) => $"/api/v1/applications/{applicationId}/candidate-profile";

    // A day past the 30th birthday, so the age doesn't flip if the date changes during the test.
    private static async Task FillProfileAsync(HttpClient candidate)
    {
        var birthDate = DateOnly.FromDateTime(DateTime.UtcNow).AddYears(-30).AddDays(-1);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var startedOn = new DateOnly(today.Year, today.Month, 1).AddYears(-2);

        (await ReadAsync(await candidate.PutAsJsonAsync("/api/v1/candidate/profile", new
        {
            firstName = "Jane",
            lastName = "Doe",
            birthDate = birthDate.ToString("yyyy-MM-dd"),
            militaryStatus = "Completed",
            drivingLicenses = new[] { "B" },
        }))).Dispose();
        (await ReadAsync(await candidate.PutAsJsonAsync(
            "/api/v1/candidate/profile/cover-letter", new { coverLetter = CoverLetter }))).Dispose();
        (await ReadAsync(await candidate.PostAsJsonAsync("/api/v1/candidate/profile/experiences", new
        {
            company = "Kumsal Lojistik",
            position = "Backend Developer",
            startedOn = startedOn.ToString("yyyy-MM-dd"),
            endedOn = (string?)null,
        }))).Dispose();
    }

    private async Task<Guid> ApplyAsync(Guid tenantId, Guid accountId, Action<Application>? change = null)
    {
        using var scope = TenantScope(tenantId);
        var candidate = Candidate.Create(
            $"aday-{Guid.NewGuid():N}@example.test", "Jane", "Doe", candidateAccountId: accountId);
        var application = Application.Create(
            Guid.NewGuid(), candidate.Id, accountId, Guid.NewGuid(), $"{tenantId}/{candidate.Id}/cv.pdf");
        change?.Invoke(application);
        var db = scope.ServiceProvider.GetRequiredService<ApplicationsDbContext>();
        db.Candidates.Add(candidate);
        db.Applications.Add(application);
        await db.SaveChangesAsync();
        return application.Id;
    }

    private async Task RequestDeletionAsync(Guid accountId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CandidateAccountsDbContext>();
        var account = await db.CandidateAccounts.SingleAsync(a => a.Id == accountId);
        account.RequestDeletion(DateTime.UtcNow);
        await db.SaveChangesAsync();
    }

    private async Task<DateTime?> FirstProfileViewedAtAsync(Guid tenantId, Guid applicationId)
    {
        using var scope = TenantScope(tenantId);
        var db = scope.ServiceProvider.GetRequiredService<ApplicationsDbContext>();
        return await db.Applications.Where(a => a.Id == applicationId).Select(a => a.FirstProfileViewedAtUtc).SingleAsync();
    }

    private IServiceScope TenantScope(Guid tenantId)
    {
        var scope = _factory.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId, "profile-tests");
        return scope;
    }

    private static async Task AssertNotFoundAsync(HttpResponseMessage response, string code)
    {
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(code, body.RootElement.GetProperty("code").GetString());
    }

    private static async Task<JsonDocument> ReadAsync(HttpResponseMessage response)
    {
        using (response)
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            return JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        }
    }
}
