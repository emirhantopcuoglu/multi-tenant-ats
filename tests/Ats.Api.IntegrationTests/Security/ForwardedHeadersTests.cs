using System.Net;
using System.Net.Http.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Hosting;

namespace Ats.Api.IntegrationTests.Security;

[Collection(ApiTestCollection.Name)]
public sealed class ForwardedHeadersTests
{
    // Matches RateLimiting:PerIpPermitLimit in appsettings.json.
    private const int PerIpPermitLimit = 5;

    private readonly AtsApiFactory _factory;

    public ForwardedHeadersTests(AtsApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task should_not_open_hangfire_dashboard_for_spoofed_localhost()
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add("X-Forwarded-For", "127.0.0.1");

        var response = await client.GetAsync("/hangfire");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task should_rate_limit_login_even_when_forwarded_for_changes()
    {
        var client = _factory.CreateClient();
        for (var attempt = 1; attempt <= PerIpPermitLimit; attempt++)
            await SendLoginAsync(client, $"203.0.113.{attempt}");

        var response = await SendLoginAsync(client, "203.0.113.99");

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
    }

    // Behind the proxy every request comes from its address, so without this all visitors would share one bucket.
    [Fact]
    public async Task should_rate_limit_each_client_on_its_own_behind_a_known_proxy()
    {
        await using var factory = _factory.WithWebHostBuilder(builder => builder.UseSetting(
            "ForwardedHeaders:KnownProxies:0", ExternalClientIpStartupFilter.ExternalClientIp.ToString()));
        var client = factory.CreateClient();
        for (var attempt = 1; attempt <= PerIpPermitLimit; attempt++)
            await SendLoginAsync(client, "203.0.113.50");

        var sameClient = await SendLoginAsync(client, "203.0.113.50");
        var otherClient = await SendLoginAsync(client, "203.0.113.51");

        Assert.Equal(HttpStatusCode.TooManyRequests, sameClient.StatusCode);
        Assert.NotEqual(HttpStatusCode.TooManyRequests, otherClient.StatusCode);
    }

    [Fact]
    public void the_api_should_refuse_to_start_when_a_known_proxy_is_not_an_ip_address()
    {
        using var factory = _factory.WithWebHostBuilder(builder =>
            builder.UseSetting("ForwardedHeaders:KnownProxies:0", "caddy"));

        var error = Record.Exception(() => factory.CreateClient());

        Assert.NotNull(error);
        Assert.Contains("ForwardedHeaders:KnownProxies", error.ToString());
    }

    private static Task<HttpResponseMessage> SendLoginAsync(HttpClient client, string forwardedFor)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
        {
            Content = JsonContent.Create(new { email = "nobody@acme.test", password = "wrong" })
        };
        request.Headers.Add("X-Forwarded-For", forwardedFor);
        return client.SendAsync(request);
    }
}
