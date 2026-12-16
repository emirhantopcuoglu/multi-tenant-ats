using Ats.Modules.Tenants.Application;
using Ats.Modules.Tenants.Domain;
using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Ats.Modules.Tenants.Infrastructure;

public sealed class TenantLogoService : ITenantLogoService
{
    private const string LogoKeyPrefix = "tenants";

    private readonly TenantsDbContext _db;
    private readonly ICurrentTenant _currentTenant;
    private readonly IFileStorage _fileStorage;
    private readonly ILogger<TenantLogoService> _logger;

    public TenantLogoService(
        TenantsDbContext db, ICurrentTenant currentTenant, IFileStorage fileStorage, ILogger<TenantLogoService> logger)
    {
        _db = db;
        _currentTenant = currentTenant;
        _fileStorage = fileStorage;
        _logger = logger;
    }

    public async Task<Result<TenantProfileDto>> UploadAsync(
        UploadTenantLogoRequest request, CancellationToken cancellationToken = default)
    {
        var png = LogoImage.Normalize(request.Content);
        if (png.IsFailure)
            return Result.Failure<TenantProfileDto>(png.Error);

        var tenant = await FindCurrentTenantAsync(cancellationToken);
        if (tenant is null)
            return Result.Failure<TenantProfileDto>(TenantProfileErrors.TenantNotFound);

        // A new key per upload keeps the current logo intact if the save below fails.
        var logoKey = $"{LogoKeyPrefix}/{tenant.Id}/logo/{Guid.NewGuid():N}.png";
        using (var content = new MemoryStream(png.Value))
            await _fileStorage.UploadAsync(
                logoKey, content, png.Value.Length, TenantLogoRules.StoredContentType, cancellationToken);

        string? replacedKey;
        try
        {
            _db.Entry(tenant).Property(t => t.Version).OriginalValue = request.Version;
            replacedKey = tenant.ReplaceLogo(logoKey);
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch
        {
            await TryDeleteAsync(logoKey);
            throw;
        }

        if (replacedKey is not null)
            await TryDeleteAsync(replacedKey);

        _logger.LogInformation("Logo replaced for tenant {TenantId}", tenant.Id);
        return Result.Success(tenant.ToProfileDto());
    }

    public async Task<Result<TenantProfileDto>> RemoveAsync(uint version, CancellationToken cancellationToken = default)
    {
        var tenant = await FindCurrentTenantAsync(cancellationToken);
        if (tenant is null)
            return Result.Failure<TenantProfileDto>(TenantProfileErrors.TenantNotFound);

        _db.Entry(tenant).Property(t => t.Version).OriginalValue = version;
        var removedKey = tenant.RemoveLogo();
        if (removedKey is null)
            return Result.Success(tenant.ToProfileDto());

        await _db.SaveChangesAsync(cancellationToken);
        await TryDeleteAsync(removedKey);
        return Result.Success(tenant.ToProfileDto());
    }

    public async Task<byte[]?> GetPublicLogoAsync(
        string slug, string logoId, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(slug) || string.IsNullOrWhiteSpace(logoId))
            return null;

        var normalizedSlug = slug.Trim().ToLower();
        var logoKey = await _db.Tenants
            .AsNoTracking()
            .Where(t => t.Slug == normalizedSlug)
            .Select(t => t.LogoKey)
            .FirstOrDefaultAsync(cancellationToken);

        // The key comes from the row, never from the URL, so the URL can't point at another file.
        if (logoKey is null || Path.GetFileNameWithoutExtension(logoKey) != logoId)
            return null;

        return await _fileStorage.DownloadAsync(logoKey, cancellationToken);
    }

    // Tenant isn't tenant-scoped, so the id from the token is used explicitly.
    private async Task<Tenant?> FindCurrentTenantAsync(CancellationToken cancellationToken)
    {
        if (_currentTenant.TenantId is not { } tenantId)
            return null;

        return await _db.Tenants.FirstOrDefaultAsync(t => t.Id == tenantId, cancellationToken);
    }

    private async Task TryDeleteAsync(string logoKey)
    {
        try
        {
            await _fileStorage.DeleteAsync(logoKey);
        }
        catch (Exception exception)
        {
            // The nightly orphan cleanup removes it later; the caller's result doesn't depend on this.
            _logger.LogError(exception, "Failed to delete the logo object {LogoKey}", logoKey);
        }
    }
}
