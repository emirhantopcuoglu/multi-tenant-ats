using Ats.Modules.Tenants.Application;
using Ats.Modules.Tenants.Domain;
using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Tenants.Infrastructure;

public sealed class TenantProfileService : ITenantProfileService
{
    private readonly TenantsDbContext _db;
    private readonly ICurrentTenant _currentTenant;

    public TenantProfileService(TenantsDbContext db, ICurrentTenant currentTenant)
    {
        _db = db;
        _currentTenant = currentTenant;
    }

    public async Task<Result<TenantProfileDto>> GetAsync(CancellationToken cancellationToken = default)
    {
        var tenant = await FindCurrentTenantAsync(cancellationToken);
        return tenant is null
            ? Result.Failure<TenantProfileDto>(TenantProfileErrors.TenantNotFound)
            : Result.Success(ToDto(tenant));
    }

    public async Task<Result<TenantProfileDto>> UpdateAsync(
        UpdateTenantProfileRequest request, CancellationToken cancellationToken = default)
    {
        var validationError = TenantProfileValidator.Validate(request);
        if (validationError is not null)
            return Result.Failure<TenantProfileDto>(validationError);

        var tenant = await FindCurrentTenantAsync(cancellationToken);
        if (tenant is null)
            return Result.Failure<TenantProfileDto>(TenantProfileErrors.TenantNotFound);

        // Saves only if the row is still the version the form loaded, otherwise it's a 409.
        _db.Entry(tenant).Property(t => t.Version).OriginalValue = request.Version;
        tenant.UpdateProfile(request.Description, request.Website, request.Location);
        tenant.UpdateCompanyFacts(request.Sector, request.EmployeeCount, request.FoundedYear);
        tenant.UpdateSocialLinks(request.LinkedInUrl, request.InstagramUrl, request.XUrl, request.GitHubUrl);
        tenant.ReplaceBenefits(request.Benefits ?? []);
        await _db.SaveChangesAsync(cancellationToken);

        return Result.Success(ToDto(tenant));
    }

    // Tenant isn't tenant-scoped, so the id from the token is used explicitly.
    private async Task<Tenant?> FindCurrentTenantAsync(CancellationToken cancellationToken)
    {
        if (_currentTenant.TenantId is not { } tenantId)
            return null;

        return await _db.Tenants.FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken);
    }

    private static TenantProfileDto ToDto(Tenant tenant) => new(
        tenant.Name,
        tenant.Slug,
        tenant.Description,
        tenant.Website,
        tenant.Location,
        tenant.Sector,
        tenant.EmployeeCount,
        tenant.FoundedYear,
        tenant.LinkedInUrl,
        tenant.InstagramUrl,
        tenant.XUrl,
        tenant.GitHubUrl,
        tenant.Benefits,
        tenant.Version);
}
