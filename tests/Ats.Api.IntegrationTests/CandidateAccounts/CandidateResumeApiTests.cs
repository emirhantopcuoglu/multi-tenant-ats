using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.CandidateAccounts.Domain;
using Ats.Modules.CandidateAccounts.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Api.IntegrationTests.CandidateAccounts;

[Collection(ApiTestCollection.Name)]
public sealed class CandidateResumeApiTests
{
    private const string ProfileUrl = "/api/v1/candidate/profile";
    private const string EducationsUrl = "/api/v1/candidate/profile/educations";
    private const string ExperiencesUrl = "/api/v1/candidate/profile/experiences";
    private const string CertificatesUrl = "/api/v1/candidate/profile/certificates";

    private readonly AtsApiFactory _factory;

    public CandidateResumeApiTests(AtsApiFactory factory) => _factory = factory;

    [Fact]
    public async Task an_education_should_be_added_changed_and_removed()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();

        using var added = await ReadAsync(await client.PostAsJsonAsync(
            EducationsUrl, Education("Bilgisayar Mühendisliği", MonthsAgo(60), MonthsAgo(12))));
        var id = Assert.Single(added.RootElement.EnumerateArray()).GetProperty("id").GetGuid();

        using var changed = await ReadAsync(await client.PutAsJsonAsync(
            $"{EducationsUrl}/{id}", Education("Yazılım Mühendisliği", MonthsAgo(60), null)));
        var entry = Assert.Single(changed.RootElement.EnumerateArray());
        Assert.Equal("Yazılım Mühendisliği", entry.GetProperty("department").GetString());
        Assert.Equal(JsonValueKind.Null, entry.GetProperty("endedOn").ValueKind);

        using var removed = await client.DeleteAsync($"{EducationsUrl}/{id}");
        Assert.Equal(HttpStatusCode.OK, removed.StatusCode);
        using var profile = await ReadAsync(await client.GetAsync(ProfileUrl));
        Assert.Empty(profile.RootElement.GetProperty("educations").EnumerateArray());

        // Gone from the table, not just from the profile: an orphaned row would still be personal data.
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CandidateAccountsDbContext>();
        Assert.False(await db.Set<CandidateEducation>().AnyAsync(e => e.Id == id));
    }

    [Fact]
    public async Task entries_should_come_back_current_first_then_most_recent()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();
        (await client.PostAsJsonAsync(ExperiencesUrl, Experience("Eski", MonthsAgo(48), MonthsAgo(24)))).Dispose();
        (await client.PostAsJsonAsync(ExperiencesUrl, Experience("Şimdiki", MonthsAgo(12), null))).Dispose();
        (await client.PostAsJsonAsync(ExperiencesUrl, Experience("Yakın", MonthsAgo(20), MonthsAgo(13)))).Dispose();

        using var profile = await ReadAsync(await client.GetAsync(ProfileUrl));

        var companies = profile.RootElement.GetProperty("experiences").EnumerateArray()
            .Select(e => e.GetProperty("company").GetString());
        Assert.Equal(["Şimdiki", "Yakın", "Eski"], companies);
    }

    [Theory]
    [InlineData("Acme", -2, null)] // on the last day of a month, next month has begun somewhere
    [InlineData("Acme", 6, 12)]
    [InlineData("<b>Acme</b>", 6, null)]
    [InlineData("1234", 6, null)]
    public async Task an_entry_that_breaks_a_rule_should_be_rejected(string company, int startedMonthsAgo, int? endedMonthsAgo)
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();

        using var response = await client.PostAsJsonAsync(ExperiencesUrl, Experience(
            company, MonthsAgo(startedMonthsAgo), endedMonthsAgo is { } ended ? MonthsAgo(ended) : null));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var profile = await ReadAsync(await client.GetAsync(ProfileUrl));
        Assert.Empty(profile.RootElement.GetProperty("experiences").EnumerateArray());
    }

    [Fact]
    public async Task another_candidates_entry_should_be_out_of_reach()
    {
        var (owner, _) = await _factory.CreateCandidateClientAsync();
        var (stranger, _) = await _factory.CreateCandidateClientAsync();
        using var added = await ReadAsync(await owner.PostAsJsonAsync(CertificatesUrl, Certificate("Scrum Master")));
        var id = added.RootElement[0].GetProperty("id").GetGuid();

        using var changed = await stranger.PutAsJsonAsync($"{CertificatesUrl}/{id}", Certificate("Ele geçirildi"));
        using var removed = await stranger.DeleteAsync($"{CertificatesUrl}/{id}");

        Assert.Equal(HttpStatusCode.NotFound, changed.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, removed.StatusCode);
        using var profile = await ReadAsync(await owner.GetAsync(ProfileUrl));
        var certificate = Assert.Single(profile.RootElement.GetProperty("certificates").EnumerateArray());
        Assert.Equal("Scrum Master", certificate.GetProperty("name").GetString());
    }

    [Fact]
    public async Task a_section_should_stop_at_its_limit()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();
        for (var i = 0; i < 10; i++)
            (await client.PostAsJsonAsync(EducationsUrl, Education("Fizik", MonthsAgo(60), MonthsAgo(12)))).Dispose();

        using var eleventh = await client.PostAsJsonAsync(EducationsUrl, Education("Fizik", MonthsAgo(60), MonthsAgo(12)));

        Assert.Equal(HttpStatusCode.BadRequest, eleventh.StatusCode);
    }

    // The client replaces its whole profile copy with this response, so missing entries would vanish from the page.
    [Fact]
    public async Task saving_the_personal_details_should_answer_with_the_entries()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();
        (await client.PostAsJsonAsync(CertificatesUrl, Certificate("Scrum Master"))).Dispose();

        using var saved = await ReadAsync(await client.PutAsJsonAsync(ProfileUrl, new { firstName = "Jane", lastName = "Doe" }));

        Assert.Single(saved.RootElement.GetProperty("certificates").EnumerateArray());
    }

    [Fact]
    public async Task the_export_should_hold_the_entries()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();
        (await client.PostAsJsonAsync(EducationsUrl, Education("Fizik", MonthsAgo(60), MonthsAgo(12)))).Dispose();
        (await client.PostAsJsonAsync(ExperiencesUrl, Experience("Kumsal Lojistik", MonthsAgo(10), null))).Dispose();
        (await client.PostAsJsonAsync(CertificatesUrl, Certificate("Scrum Master"))).Dispose();

        using var export = await ReadAsync(await client.GetAsync("/api/v1/candidate/account/export"));

        var account = export.RootElement.GetProperty("account");
        Assert.Equal("Bachelor", account.GetProperty("educations")[0].GetProperty("level").GetString());
        Assert.Equal("Kumsal Lojistik", account.GetProperty("experiences")[0].GetProperty("company").GetString());
        Assert.Equal("Scrum Master", account.GetProperty("certificates")[0].GetProperty("name").GetString());
    }

    private static object Education(string department, string startedOn, string? endedOn) => new
    {
        level = "Bachelor",
        school = "Ege Üniversitesi",
        department,
        startedOn,
        endedOn,
    };

    private static object Experience(string company, string startedOn, string? endedOn) => new
    {
        company,
        position = "Backend Developer",
        startedOn,
        endedOn,
    };

    private static object Certificate(string name) => new { name, issuer = "Scrum.org", issuedOn = MonthsAgo(6) };

    // Relative to today, so the dates never drift into the future or past the 70-year limit.
    private static string MonthsAgo(int months)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        return new DateOnly(today.Year, today.Month, 1).AddMonths(-months).ToString("yyyy-MM-dd");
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
