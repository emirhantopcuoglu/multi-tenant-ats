using System.Net;
using Ats.Api.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Ats.Api.IntegrationTests.Security;

// The factory allows localhost only, as a server allows its own domain.
[Collection(ApiTestCollection.Name)]
public sealed class HostFilteringTests
{
    private readonly AtsApiFactory _factory;

    public HostFilteringTests(AtsApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task a_request_for_another_host_should_be_refused()
    {
        var client = _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("http://attacker.example")
        });

        var response = await client.GetAsync("/health/live");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
