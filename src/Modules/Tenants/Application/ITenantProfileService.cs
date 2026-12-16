using Ats.Modules.Tenants.Domain;
using Ats.Shared.Kernel;

namespace Ats.Modules.Tenants.Application;

// Name and slug are read-only; they are set at registration.
public sealed record TenantProfileDto(
    string CompanyName,
    string Slug,
    string? Description,
    string? Website,
    string? Location,
    CompanySector? Sector,
    EmployeeCountRange? EmployeeCount,
    int? FoundedYear,
    string? LinkedInUrl,
    string? InstagramUrl,
    string? XUrl,
    string? GitHubUrl,
    IReadOnlyList<Benefit> Benefits,
    string? LogoId,
    uint Version);

// A full replace: a field left out is cleared, like a blank one.
public sealed record UpdateTenantProfileRequest(
    string? Description,
    string? Website,
    string? Location,
    uint Version,
    CompanySector? Sector = null,
    EmployeeCountRange? EmployeeCount = null,
    int? FoundedYear = null,
    string? LinkedInUrl = null,
    string? InstagramUrl = null,
    string? XUrl = null,
    string? GitHubUrl = null,
    IReadOnlyList<Benefit>? Benefits = null);

public interface ITenantProfileService
{
    Task<Result<TenantProfileDto>> GetAsync(CancellationToken cancellationToken = default);
    Task<Result<TenantProfileDto>> UpdateAsync(
        UpdateTenantProfileRequest request, CancellationToken cancellationToken = default);
}

public static class TenantProfileErrors
{
    public static readonly Error TenantNotFound =
        new("tenant_profile.not_found", "The tenant for this account no longer exists.");

    public static readonly Error DescriptionTooLong =
        new("tenant_profile.description_too_long", "Description is too long.");

    public static readonly Error WebsiteTooLong =
        new("tenant_profile.website_too_long", "Website is too long.");

    public static readonly Error LocationTooLong =
        new("tenant_profile.location_too_long", "Location is too long.");

    public static readonly Error WebsiteNotAnAbsoluteHttpUrl =
        new("tenant_profile.website_invalid", "Website must be a full http(s) URL.");

    public static readonly Error SectorUnknown =
        new("tenant_profile.sector_invalid", "Unknown sector.");

    public static readonly Error EmployeeCountUnknown =
        new("tenant_profile.employee_count_invalid", "Unknown employee count range.");

    public static readonly Error FoundedYearOutOfRange =
        new("tenant_profile.founded_year_invalid", $"Founded year must be between {Tenant.EarliestFoundedYear} and this year.");

    public static readonly Error BenefitUnknown =
        new("tenant_profile.benefit_invalid", "Unknown benefit.");

    public static readonly Error LinkedInUrlInvalid =
        new("tenant_profile.linkedin_invalid", "LinkedIn link must be an https://linkedin.com address.");

    public static readonly Error InstagramUrlInvalid =
        new("tenant_profile.instagram_invalid", "Instagram link must be an https://instagram.com address.");

    public static readonly Error XUrlInvalid =
        new("tenant_profile.x_invalid", "X link must be an https://x.com or https://twitter.com address.");

    public static readonly Error GitHubUrlInvalid =
        new("tenant_profile.github_invalid", "GitHub link must be an https://github.com address.");
}
