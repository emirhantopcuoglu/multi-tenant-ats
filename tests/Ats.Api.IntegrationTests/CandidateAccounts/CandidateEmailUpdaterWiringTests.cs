using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Applications.Infrastructure;
using Ats.Shared.Kernel;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Api.IntegrationTests.CandidateAccounts;

[Collection(ApiTestCollection.Name)]
public sealed class CandidateEmailUpdaterWiringTests
{
    private readonly AtsApiFactory _factory;

    public CandidateEmailUpdaterWiringTests(AtsApiFactory factory) => _factory = factory;

    // A module that keeps the email without an updater sends status emails to the old address.
    [Fact]
    public void every_module_that_keeps_a_copy_of_the_candidates_email_should_update_it()
    {
        using var scope = _factory.Services.CreateScope();

        var updaters = scope.ServiceProvider.GetServices<ICandidateEmailUpdater>().Select(u => u.GetType());

        Assert.Equal([typeof(ApplicationCandidateEmailUpdater)], updaters);
    }
}
