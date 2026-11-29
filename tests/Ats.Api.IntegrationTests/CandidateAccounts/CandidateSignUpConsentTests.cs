using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Ats.Api.IntegrationTests.Infrastructure;

namespace Ats.Api.IntegrationTests.CandidateAccounts;

[Collection(ApiTestCollection.Name)]
public sealed class CandidateSignUpConsentTests
{
    private const string Password = "Correct-Horse-9";

    private readonly AtsApiFactory _factory;

    public CandidateSignUpConsentTests(AtsApiFactory factory) => _factory = factory;

    // An older client, or a raw request, that leaves the field out must not get an account.
    [Fact]
    public async Task signing_up_without_the_consent_field_should_be_refused()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(ExternalClientIpStartupFilter.ClientIpHeader, ExternalClientIpStartupFilter.NextClientIp());

        using var response = await client.PostAsJsonAsync("/api/v1/candidate/auth/register", new
        {
            email = $"candidate-{Guid.NewGuid():N}@example.test",
            password = Password,
            firstName = "Ece",
            lastName = "Tan",
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("candidate_auth.consent_required", body.RootElement.GetProperty("code").GetString());
    }
}
