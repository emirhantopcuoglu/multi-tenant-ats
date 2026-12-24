namespace Ats.Shared.Contracts.Tenants;

// Read port into the Tenants module. Not tenant-scoped: the Tenant entity has no query filter
// and the public marketplace spans all tenants.
public interface ITenantDirectory
{
    // Batched to avoid one query per row. Missing ids are left out.
    Task<IReadOnlyDictionary<Guid, TenantSummary>> GetSummariesAsync(
        IReadOnlyCollection<Guid> tenantIds, CancellationToken cancellationToken = default);

    // Lets the Jobs search match company names without knowing the Tenants schema.
    Task<IReadOnlyCollection<Guid>> SearchIdsByNameAsync(
        string term, CancellationToken cancellationToken = default);

    // Null if no tenant has this slug.
    Task<TenantPublicProfile?> GetPublicProfileBySlugAsync(
        string slug, CancellationToken cancellationToken = default);

    // For the new-application fan-out. Takes the tenant explicitly: consumers have no ambient tenant.
    Task<IReadOnlyCollection<Guid>> GetTenantUserIdsAsync(
        Guid tenantId, CancellationToken cancellationToken = default);

    // Null for a deactivated user, an unknown one, or one from another tenant.
    Task<ActiveTenantUser?> GetActiveUserAsync(
        Guid tenantId, Guid userId, CancellationToken cancellationToken = default);
}

public sealed record ActiveTenantUser(Guid Id, string FirstName, string LastName);

// LogoId is null for a company without a logo; it changes with every upload.
public sealed record TenantSummary(Guid Id, string CompanyName, string Slug, string? LogoId = null);

// Null fields were never filled in; the page hides them. Sector, EmployeeCount and Benefits are enum
// names: Contracts can't reference the enums, and the page only needs the names.
public sealed record TenantPublicProfile(
    Guid Id,
    string CompanyName,
    string Slug,
    string? Description,
    string? Website,
    string? Location,
    string? Sector,
    string? EmployeeCount,
    int? FoundedYear,
    string? LinkedInUrl,
    string? InstagramUrl,
    string? XUrl,
    string? GitHubUrl,
    IReadOnlyList<string> Benefits,
    string? LogoId);
