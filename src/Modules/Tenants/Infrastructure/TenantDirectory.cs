using Ats.Modules.Tenants.Domain;
using Ats.Shared.Contracts.Tenants;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Tenants.Infrastructure;

// Reads span all tenants (Tenant has no query filter); the public feed needs that.
public sealed class TenantDirectory : ITenantDirectory
{
    private readonly TenantsDbContext _db;

    public TenantDirectory(TenantsDbContext db) => _db = db;

    public async Task<IReadOnlyDictionary<Guid, TenantSummary>> GetSummariesAsync(
        IReadOnlyCollection<Guid> tenantIds, CancellationToken cancellationToken = default)
    {
        if (tenantIds.Count == 0)
            return new Dictionary<Guid, TenantSummary>();

        var ids = tenantIds.Distinct().ToList();

        return await _db.Tenants
            .AsNoTracking()
            .Where(t => ids.Contains(t.Id))
            .ToDictionaryAsync(
                t => t.Id,
                t => new TenantSummary(t.Id, t.Name, t.Slug, t.LogoId),
                cancellationToken);
    }

    public async Task<IReadOnlyCollection<Guid>> SearchIdsByNameAsync(
        string term, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(term))
            return Array.Empty<Guid>();

        // Translates to lower(Name) LIKE, same as the job title search.
        var normalized = term.Trim().ToLower();

        return await _db.Tenants
            .AsNoTracking()
            .Where(t => t.Name.ToLower().Contains(normalized))
            .Select(t => t.Id)
            .ToListAsync(cancellationToken);
    }

    public async Task<TenantPublicProfile?> GetPublicProfileBySlugAsync(
        string slug, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(slug))
            return null;

        var normalized = slug.Trim().ToLower();

        // Mapped in memory: the enum-to-name step has no SQL translation.
        var tenant = await _db.Tenants
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Slug == normalized, cancellationToken);

        return tenant is null ? null : ToPublicProfile(tenant);
    }

    private static TenantPublicProfile ToPublicProfile(Tenant tenant) => new(
        tenant.Id,
        tenant.Name,
        tenant.Slug,
        tenant.Description,
        tenant.Website,
        tenant.Location,
        tenant.Sector?.ToString(),
        tenant.EmployeeCount?.ToString(),
        tenant.FoundedYear,
        tenant.LinkedInUrl,
        tenant.InstagramUrl,
        tenant.XUrl,
        tenant.GitHubUrl,
        tenant.Benefits.Select(benefit => benefit.ToString()).ToList(),
        tenant.LogoId);

    public async Task<IReadOnlyCollection<Guid>> GetTenantUserIdsAsync(
        Guid tenantId, CancellationToken cancellationToken = default)
    {
        // ApplicationUser isn't ITenantScoped, so the tenant filter is explicit.
        return await _db.Users
            .AsNoTracking()
            .Where(u => u.TenantId == tenantId)
            .Select(u => u.Id)
            .ToListAsync(cancellationToken);
    }

    // DeactivatedAtUtc rather than IsActive: IsActive is computed and has no SQL translation.
    public Task<ActiveTenantUser?> GetActiveUserAsync(
        Guid tenantId, Guid userId, CancellationToken cancellationToken = default) =>
        _db.Users
            .Where(u => u.Id == userId && u.TenantId == tenantId && u.DeactivatedAtUtc == null)
            .Select(u => new ActiveTenantUser(u.Id, u.FirstName, u.LastName))
            .FirstOrDefaultAsync(cancellationToken);
}
