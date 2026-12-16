using Ats.Modules.Tenants.Domain;
using Ats.Shared.Kernel;

namespace Ats.Modules.Tenants.Application;

// Returns typed errors; the entity's guards would throw and become a 500.
public static class TenantProfileValidator
{
    // The careers page labels each link with the site it opens, so the link must really go there.
    private static readonly (Func<UpdateTenantProfileRequest, string?> Link, string[] Hosts, Error Error)[]
        SocialLinkRules =
        [
            (request => request.LinkedInUrl, ["linkedin.com"], TenantProfileErrors.LinkedInUrlInvalid),
            (request => request.InstagramUrl, ["instagram.com"], TenantProfileErrors.InstagramUrlInvalid),
            (request => request.XUrl, ["x.com", "twitter.com"], TenantProfileErrors.XUrlInvalid),
            (request => request.GitHubUrl, ["github.com"], TenantProfileErrors.GitHubUrlInvalid),
        ];

    public static Error? Validate(UpdateTenantProfileRequest request) =>
        ValidateText(request)
        ?? ValidateCompanyFacts(request)
        ?? ValidateSocialLinks(request)
        ?? ValidateBenefits(request);

    private static Error? ValidateText(UpdateTenantProfileRequest request)
    {
        if (request.Description?.Trim().Length > Tenant.DescriptionMaxLength)
            return TenantProfileErrors.DescriptionTooLong;

        if (request.Website?.Trim().Length > Tenant.WebsiteMaxLength)
            return TenantProfileErrors.WebsiteTooLong;

        if (request.Location?.Trim().Length > Tenant.LocationMaxLength)
            return TenantProfileErrors.LocationTooLong;

        if (!string.IsNullOrWhiteSpace(request.Website) && !IsAbsoluteHttpUrl(request.Website.Trim()))
            return TenantProfileErrors.WebsiteNotAnAbsoluteHttpUrl;

        return null;
    }

    // An unknown enum name already fails JSON binding. These catch plain numbers, which do bind.
    private static Error? ValidateCompanyFacts(UpdateTenantProfileRequest request)
    {
        if (request.Sector is { } sector && !Enum.IsDefined(sector))
            return TenantProfileErrors.SectorUnknown;

        if (request.EmployeeCount is { } range && !Enum.IsDefined(range))
            return TenantProfileErrors.EmployeeCountUnknown;

        if (request.FoundedYear is { } year && !Tenant.IsPlausibleFoundedYear(year))
            return TenantProfileErrors.FoundedYearOutOfRange;

        return null;
    }

    private static Error? ValidateSocialLinks(UpdateTenantProfileRequest request)
    {
        foreach (var (link, hosts, error) in SocialLinkRules)
        {
            var url = link(request)?.Trim();
            if (!string.IsNullOrEmpty(url) && !IsLinkTo(url, hosts))
                return error;
        }

        return null;
    }

    private static Error? ValidateBenefits(UpdateTenantProfileRequest request) =>
        request.Benefits?.Any(benefit => !Enum.IsDefined(benefit)) == true
            ? TenantProfileErrors.BenefitUnknown
            : null;

    // Rendered as a link on the careers page, so it must be an absolute http(s) URL.
    private static bool IsAbsoluteHttpUrl(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri)
        && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);

    // The site's own host or a subdomain of it, such as tr.linkedin.com. A look-alike such as
    // linkedin.com.example.org has a different host, and so does https://linkedin.com@example.org.
    private static bool IsLinkTo(string url, string[] hosts) =>
        url.Length <= Tenant.SocialLinkMaxLength
        && Uri.TryCreate(url, UriKind.Absolute, out var uri)
        && uri.Scheme == Uri.UriSchemeHttps
        && uri.IsDefaultPort
        && uri.UserInfo.Length == 0
        && hosts.Any(host => uri.Host.Equals(host, StringComparison.OrdinalIgnoreCase)
            || uri.Host.EndsWith("." + host, StringComparison.OrdinalIgnoreCase));
}
