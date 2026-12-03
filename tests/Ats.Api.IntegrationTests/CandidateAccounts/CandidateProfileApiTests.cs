using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Ats.Api.IntegrationTests.Infrastructure;

namespace Ats.Api.IntegrationTests.CandidateAccounts;

[Collection(ApiTestCollection.Name)]
public sealed class CandidateProfileApiTests
{
    private const string Url = "/api/v1/candidate/profile";
    private const string CoverLetterUrl = "/api/v1/candidate/profile/cover-letter";
    private const string Letter = "Beş yıldır lojistik yazılımları geliştiriyorum ve bu ekibe katkı vermek isterim.";

    private readonly AtsApiFactory _factory;

    public CandidateProfileApiTests(AtsApiFactory factory) => _factory = factory;

    [Fact]
    public async Task military_status_and_licences_should_be_saved_and_read_back()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();

        using var saved = await client.PutAsJsonAsync(
            Url, Profile(militaryStatus: "Postponed", drivingLicenses: ["C", "B", "B"]));

        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        using var profile = await ReadAsync(await client.GetAsync(Url));
        Assert.Equal("Postponed", profile.RootElement.GetProperty("militaryStatus").GetString());
        Assert.Equal(["B", "C"], Licenses(profile.RootElement));
    }

    [Fact]
    public async Task leaving_them_out_should_clear_them()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();
        (await client.PutAsJsonAsync(Url, Profile(militaryStatus: "Completed", drivingLicenses: ["B"]))).Dispose();

        using var cleared = await client.PutAsJsonAsync(Url, Profile(militaryStatus: null, drivingLicenses: null));

        using var profile = await ReadAsync(cleared);
        Assert.Equal(JsonValueKind.Null, profile.RootElement.GetProperty("militaryStatus").ValueKind);
        Assert.Empty(Licenses(profile.RootElement));
    }

    [Theory]
    [InlineData("\"Navy\"", "[]")]
    [InlineData("99", "[]")]
    [InlineData("null", "[\"Z\"]")]
    [InlineData("null", "[99]")]
    public async Task an_unknown_value_should_be_rejected(string militaryStatus, string drivingLicenses)
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();
        var body = $$"""
            {"firstName":"Jane","lastName":"Doe","militaryStatus":{{militaryStatus}},"drivingLicenses":{{drivingLicenses}}}
            """;

        using var response = await client.PutAsync(
            Url, new StringContent(body, System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task the_export_should_hold_them()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();
        (await client.PutAsJsonAsync(Url, Profile(militaryStatus: "Exempt", drivingLicenses: ["A2"]))).Dispose();

        using var export = await ReadAsync(await client.GetAsync("/api/v1/candidate/account/export"));

        var account = export.RootElement.GetProperty("account");
        Assert.Equal("Exempt", account.GetProperty("militaryStatus").GetString());
        Assert.Equal(["A2"], Licenses(account));
    }

    [Fact]
    public async Task the_cover_letter_should_survive_a_save_of_the_other_details()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();
        using var saved = await client.PutAsJsonAsync(CoverLetterUrl, new { coverLetter = $"  {Letter}  " });
        Assert.Equal(Letter, (await ReadAsync(saved)).RootElement.GetProperty("coverLetter").GetString());

        (await client.PutAsJsonAsync(Url, Profile(militaryStatus: null, drivingLicenses: null))).Dispose();

        using var profile = await ReadAsync(await client.GetAsync(Url));
        Assert.Equal(Letter, profile.RootElement.GetProperty("coverLetter").GetString());
    }

    [Fact]
    public async Task a_blank_cover_letter_should_remove_it()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();
        (await client.PutAsJsonAsync(CoverLetterUrl, new { coverLetter = Letter })).Dispose();

        using var removed = await client.PutAsJsonAsync(CoverLetterUrl, new { coverLetter = " " });

        using var profile = await ReadAsync(removed);
        Assert.Equal(JsonValueKind.Null, profile.RootElement.GetProperty("coverLetter").ValueKind);
    }

    [Fact]
    public async Task a_cover_letter_that_breaks_the_rules_should_be_rejected()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();

        using var response = await client.PutAsJsonAsync(CoverLetterUrl, new { coverLetter = "Too short." });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task the_export_should_hold_the_cover_letter()
    {
        var (client, _) = await _factory.CreateCandidateClientAsync();
        (await client.PutAsJsonAsync(CoverLetterUrl, new { coverLetter = Letter })).Dispose();

        using var export = await ReadAsync(await client.GetAsync("/api/v1/candidate/account/export"));

        Assert.Equal(Letter, export.RootElement.GetProperty("account").GetProperty("coverLetter").GetString());
    }

    private static object Profile(string? militaryStatus, string[]? drivingLicenses) => new
    {
        firstName = "Jane",
        lastName = "Doe",
        militaryStatus,
        drivingLicenses,
    };

    private static string[] Licenses(JsonElement element) =>
        element.GetProperty("drivingLicenses").EnumerateArray().Select(item => item.GetString()!).ToArray();

    private static async Task<JsonDocument> ReadAsync(HttpResponseMessage response)
    {
        using (response)
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            return JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        }
    }
}
