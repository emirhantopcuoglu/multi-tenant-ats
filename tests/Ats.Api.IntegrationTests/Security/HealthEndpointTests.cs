using System.Text.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Api.IntegrationTests.Security;

// The check list names the services behind the API and carries their error messages.
[Collection(ApiTestCollection.Name)]
public sealed class HealthEndpointTests
{
    private static readonly string[] Statuses = ["Healthy", "Degraded", "Unhealthy"];

    private readonly AtsApiFactory _factory;

    public HealthEndpointTests(AtsApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task the_public_readiness_check_should_answer_with_the_status_only()
    {
        var response = await _factory.CreateClient().GetAsync("/health/ready");

        Assert.Contains(await response.Content.ReadAsStringAsync(), Statuses);
    }

    [Fact]
    public async Task the_metrics_port_should_list_each_readiness_check()
    {
        var metricsPort = _factory.Services.GetRequiredService<IConfiguration>().GetValue<int>("Metrics:Port");
        await using var factory = _factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddTransient<IStartupFilter>(_ => new LocalPortStartupFilter(metricsPort))));

        var response = await factory.CreateClient().GetAsync("/health/ready");

        using var report = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var names = report.RootElement.GetProperty("checks").EnumerateArray()
            .Select(check => check.GetProperty("name").GetString());
        Assert.Contains("postgres", names);
    }
}
