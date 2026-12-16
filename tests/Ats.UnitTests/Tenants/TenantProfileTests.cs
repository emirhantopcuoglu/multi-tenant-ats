using Ats.Modules.Tenants.Domain;
using Ats.Shared.Kernel;

namespace Ats.UnitTests.Tenants;

public class TenantProfileTests
{
    [Fact]
    public void should_keep_benefits_in_list_order_without_duplicates()
    {
        var tenant = Tenant.Create("Acme Inc", "acme");

        tenant.ReplaceBenefits([Benefit.StockOptions, Benefit.PrivateHealthInsurance, Benefit.StockOptions]);

        Assert.Equal([Benefit.PrivateHealthInsurance, Benefit.StockOptions], tenant.Benefits);
    }

    [Fact]
    public void should_trim_social_links_and_turn_blank_ones_into_null()
    {
        var tenant = Tenant.Create("Acme Inc", "acme");

        tenant.UpdateSocialLinks(" https://www.linkedin.com/company/acme ", "  ", null, "");

        Assert.Equal("https://www.linkedin.com/company/acme", tenant.LinkedInUrl);
        Assert.Null(tenant.InstagramUrl);
        Assert.Null(tenant.XUrl);
        Assert.Null(tenant.GitHubUrl);
    }

    [Fact]
    public void should_refuse_a_founded_year_in_the_future()
    {
        var tenant = Tenant.Create("Acme Inc", "acme");

        Assert.Throws<ArgumentOutOfRangeException>(
            () => tenant.UpdateCompanyFacts(null, null, DateTime.UtcNow.Year + 1));
    }
}
