using System.Net;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Shared.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Api.IntegrationTests.Security;

[Collection(ApiTestCollection.Name)]
public sealed class SessionRefreshRateLimitTests
{
    private readonly AtsApiFactory _factory;

    public SessionRefreshRateLimitTests(AtsApiFactory factory) => _factory = factory;

    [Theory]
    [InlineData("/api/v1/auth/refresh")]
    [InlineData("/api/v1/candidate/auth/refresh")]
    public async Task refreshing_should_not_use_up_the_sign_in_limit(string url)
    {
        var client = NewClient();

        // One more than the sign-in limit allows.
        for (var i = 0; i <= Options.PerIpPermitLimit; i++)
        {
            using var response = await client.PostAsync(url, content: null);
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }
    }

    [Theory]
    [InlineData("/api/v1/auth/refresh")]
    [InlineData("/api/v1/candidate/auth/refresh")]
    public async Task refreshing_should_still_be_limited_per_ip(string url)
    {
        var client = NewClient();

        for (var i = 0; i < Options.SessionRefreshPermitLimit; i++)
        {
            using var allowed = await client.PostAsync(url, content: null);
            Assert.Equal(HttpStatusCode.Unauthorized, allowed.StatusCode);
        }

        using var refused = await client.PostAsync(url, content: null);
        Assert.Equal(HttpStatusCode.TooManyRequests, refused.StatusCode);
    }

    private RateLimitingOptions Options =>
        _factory.Services.GetRequiredService<IConfiguration>()
            .GetSection(RateLimitingOptions.SectionName).Get<RateLimitingOptions>()!;

    private HttpClient NewClient()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(ExternalClientIpStartupFilter.ClientIpHeader, ExternalClientIpStartupFilter.NextClientIp());
        return client;
    }
}
