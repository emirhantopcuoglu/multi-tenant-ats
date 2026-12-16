using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Tenants.Infrastructure;

// The current logo of each company. A replaced or removed one is no longer claimed.
public sealed class TenantLogoFileOwner : IStoredFileOwner
{
    private readonly TenantsDbContext _db;

    public TenantLogoFileOwner(TenantsDbContext db) => _db = db;

    public async Task<IReadOnlyCollection<string>> FindReferencedAsync(
        IReadOnlyCollection<string> keys, CancellationToken cancellationToken = default) =>
        await _db.Tenants
            .Where(tenant => tenant.LogoKey != null && keys.Contains(tenant.LogoKey))
            .Select(tenant => tenant.LogoKey!)
            .ToListAsync(cancellationToken);
}
