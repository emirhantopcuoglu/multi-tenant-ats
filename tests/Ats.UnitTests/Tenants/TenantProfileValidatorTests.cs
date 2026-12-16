using Ats.Modules.Tenants.Application;
using Ats.Modules.Tenants.Domain;
using Ats.Shared.Kernel;

namespace Ats.UnitTests.Tenants;

public class TenantProfileValidatorTests
{
    [Theory]
    [InlineData("https://www.linkedin.com/company/acme")]
    [InlineData("https://linkedin.com/company/acme")]
    [InlineData("https://tr.linkedin.com/company/acme")]
    [InlineData("  https://www.linkedin.com/company/acme  ")]
    public void should_accept_a_linkedin_link_on_linkedin(string url)
    {
        Assert.Null(TenantProfileValidator.Validate(Request() with { LinkedInUrl = url }));
    }

    [Theory]
    [InlineData("http://www.linkedin.com/company/acme")] // not https
    [InlineData("https://linkedin.com.example.org/acme")] // look-alike host
    [InlineData("https://evillinkedin.com/acme")] // suffix without a dot
    [InlineData("https://linkedin.com@example.org/acme")] // real host is example.org
    [InlineData("https://www.linkedin.com:8443/company/acme")] // odd port
    [InlineData("https://www.instagram.com/acme")] // another platform
    [InlineData("linkedin.com/company/acme")] // relative
    [InlineData("javascript:alert(1)")]
    public void should_reject_a_linkedin_link_that_goes_elsewhere(string url)
    {
        var error = TenantProfileValidator.Validate(Request() with { LinkedInUrl = url });

        Assert.Equal(TenantProfileErrors.LinkedInUrlInvalid, error);
    }

    [Theory]
    [InlineData("https://x.com/acme")]
    [InlineData("https://twitter.com/acme")]
    [InlineData("https://mobile.twitter.com/acme")]
    public void should_accept_both_hosts_for_x(string url)
    {
        Assert.Null(TenantProfileValidator.Validate(Request() with { XUrl = url }));
    }

    [Fact]
    public void should_name_the_platform_whose_link_is_wrong()
    {
        var request = Request() with
        {
            InstagramUrl = "https://www.instagram.com/acme",
            GitHubUrl = "https://gitlab.com/acme",
        };

        Assert.Equal(TenantProfileErrors.GitHubUrlInvalid, TenantProfileValidator.Validate(request));
    }

    [Fact]
    public void should_reject_a_link_over_the_length_cap()
    {
        var url = "https://github.com/" + new string('a', Tenant.SocialLinkMaxLength);

        var error = TenantProfileValidator.Validate(Request() with { GitHubUrl = url });

        Assert.Equal(TenantProfileErrors.GitHubUrlInvalid, error);
    }

    [Fact]
    public void should_accept_blank_links_as_cleared()
    {
        var request = Request() with { LinkedInUrl = "", InstagramUrl = "   ", XUrl = null };

        Assert.Null(TenantProfileValidator.Validate(request));
    }

    [Theory]
    [InlineData(Tenant.EarliestFoundedYear - 1)]
    [InlineData(0)]
    [InlineData(-5)]
    public void should_reject_a_founded_year_before_the_earliest(int year)
    {
        var error = TenantProfileValidator.Validate(Request() with { FoundedYear = year });

        Assert.Equal(TenantProfileErrors.FoundedYearOutOfRange, error);
    }

    [Fact]
    public void should_reject_a_founded_year_in_the_future()
    {
        var nextYear = DateTime.UtcNow.Year + 1;

        var error = TenantProfileValidator.Validate(Request() with { FoundedYear = nextYear });

        Assert.Equal(TenantProfileErrors.FoundedYearOutOfRange, error);
    }

    [Fact]
    public void should_accept_this_year_and_the_earliest_year()
    {
        Assert.Null(TenantProfileValidator.Validate(Request() with { FoundedYear = DateTime.UtcNow.Year }));
        Assert.Null(TenantProfileValidator.Validate(Request() with { FoundedYear = Tenant.EarliestFoundedYear }));
    }

    // JSON binding refuses unknown names but lets a plain number through.
    [Fact]
    public void should_reject_enum_numbers_that_have_no_name()
    {
        Assert.Equal(
            TenantProfileErrors.SectorUnknown,
            TenantProfileValidator.Validate(Request() with { Sector = (CompanySector)99 }));
        Assert.Equal(
            TenantProfileErrors.EmployeeCountUnknown,
            TenantProfileValidator.Validate(Request() with { EmployeeCount = (EmployeeCountRange)99 }));
        Assert.Equal(
            TenantProfileErrors.BenefitUnknown,
            TenantProfileValidator.Validate(Request() with { Benefits = [Benefit.MealCard, (Benefit)99] }));
    }

    private static UpdateTenantProfileRequest Request() => new(null, null, null, Version: 1);
}
