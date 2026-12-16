using Ats.IntegrationTests.Shared;
using Ats.Modules.Tenants.Application;
using Ats.Modules.Tenants.Domain;
using Ats.Modules.Tenants.Infrastructure;
using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using SkiaSharp;

namespace Ats.IntegrationTests.Tenants;

// Against real Postgres, with storage recorded instead of MinIO.
[Collection("Integration")]
public sealed class TenantLogoServiceTests
{
    private readonly PostgresContainerFixture _fixture;

    public TenantLogoServiceTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_store_the_logo_under_the_tenant_and_return_its_id()
    {
        // Arrange
        var tenantId = await SeedTenantAsync();
        var storage = new RecordingFileStorage();

        // Act
        var result = await UploadAsync(tenantId, storage, await VersionAsync(tenantId));

        // Assert: the key is generated, never taken from the upload
        Assert.True(result.IsSuccess);
        var key = Assert.Single(storage.Uploaded);
        Assert.Matches($"^tenants/{tenantId}/logo/[0-9a-f]{{32}}\\.png$", key);
        Assert.Equal(Path.GetFileNameWithoutExtension(key), result.Value.LogoId);
    }

    [Fact]
    public async Task should_delete_the_old_logo_only_after_the_new_one_is_saved()
    {
        // Arrange
        var tenantId = await SeedTenantAsync();
        var storage = new RecordingFileStorage();
        var first = await UploadAsync(tenantId, storage, await VersionAsync(tenantId));

        // Act
        var second = await UploadAsync(tenantId, storage, first.Value.Version);

        // Assert
        Assert.True(second.IsSuccess);
        Assert.Equal([storage.Uploaded[0]], storage.Deleted);
        Assert.NotEqual(first.Value.LogoId, second.Value.LogoId);
    }

    // The form's version goes with the upload, so a stale form can't hide someone else's save.
    [Fact]
    public async Task should_refuse_a_stale_version_and_remove_the_file_it_just_stored()
    {
        // Arrange
        var tenantId = await SeedTenantAsync();
        var storage = new RecordingFileStorage();
        var staleVersion = await VersionAsync(tenantId);
        await UploadAsync(tenantId, new RecordingFileStorage(), staleVersion);

        // Act
        var stale = () => UploadAsync(tenantId, storage, staleVersion);

        // Assert
        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(stale);
        Assert.Equal(storage.Uploaded, storage.Deleted);
    }

    [Fact]
    public async Task should_not_store_anything_for_a_file_that_is_not_an_image()
    {
        // Arrange
        var tenantId = await SeedTenantAsync();
        var storage = new RecordingFileStorage();

        // Act
        var result = await UploadAsync(
            tenantId, storage, await VersionAsync(tenantId), "<svg onload=\"alert(1)\"/>"u8.ToArray());

        // Assert
        Assert.Equal(TenantLogoErrors.UnsupportedType, result.Error);
        Assert.Empty(storage.Uploaded);
    }

    [Fact]
    public async Task should_clear_the_logo_and_delete_its_file_on_remove()
    {
        // Arrange
        var tenantId = await SeedTenantAsync();
        var storage = new RecordingFileStorage();
        var uploaded = await UploadAsync(tenantId, storage, await VersionAsync(tenantId));

        // Act
        var removed = await Service(tenantId, storage).RemoveAsync(uploaded.Value.Version);

        // Assert
        Assert.True(removed.IsSuccess);
        Assert.Null(removed.Value.LogoId);
        Assert.Equal(storage.Uploaded, storage.Deleted);
    }

    [Fact]
    public async Task should_serve_only_the_current_logo()
    {
        // Arrange
        var slug = $"acme-{Guid.NewGuid():N}"[..20];
        var tenantId = await SeedTenantAsync(slug);
        var storage = new RecordingFileStorage { DownloadContent = [1, 2, 3] };
        var first = await UploadAsync(tenantId, storage, await VersionAsync(tenantId));
        var second = await UploadAsync(tenantId, storage, first.Value.Version);
        var anonymous = Service(null, storage);

        // Act + Assert: the replaced id and other slugs get nothing
        Assert.Equal([1, 2, 3], await anonymous.GetPublicLogoAsync(slug.ToUpperInvariant(), second.Value.LogoId!));
        Assert.Null(await anonymous.GetPublicLogoAsync(slug, first.Value.LogoId!));
        Assert.Null(await anonymous.GetPublicLogoAsync("someone-else", second.Value.LogoId!));
    }

    // Without this the nightly cleanup would delete every logo a day after upload.
    [Fact]
    public async Task the_file_owner_should_claim_the_current_logo_only()
    {
        // Arrange
        var tenantId = await SeedTenantAsync();
        var storage = new RecordingFileStorage();
        var first = await UploadAsync(tenantId, storage, await VersionAsync(tenantId));
        await UploadAsync(tenantId, storage, first.Value.Version);

        // Act
        await using var db = Db(null);
        var claimed = await new TenantLogoFileOwner(db).FindReferencedAsync(storage.Uploaded);

        // Assert
        Assert.Equal([storage.Uploaded[1]], claimed);
    }

    private Task<Result<TenantProfileDto>> UploadAsync(
        Guid tenantId, RecordingFileStorage storage, uint version, byte[]? content = null) =>
        Service(tenantId, storage).UploadAsync(new UploadTenantLogoRequest(content ?? Png(), version));

    private TenantLogoService Service(Guid? tenantId, IFileStorage storage) =>
        new(Db(tenantId), new FixedTenant(tenantId), storage, NullLogger<TenantLogoService>.Instance);

    private TenantsDbContext Db(Guid? tenantId)
    {
        var tenant = new FixedTenant(tenantId);
        return new TenantsDbContext(PostgresContainerFixture.BuildTenantsOptions(_fixture.ConnectionString, tenant), tenant);
    }

    private async Task<uint> VersionAsync(Guid tenantId)
    {
        await using var db = Db(null);
        return (await db.Tenants.SingleAsync(t => t.Id == tenantId)).Version;
    }

    private async Task<Guid> SeedTenantAsync(string? slug = null)
    {
        await using var db = Db(null);
        var company = Tenant.Create("Acme Inc", slug ?? $"acme-{Guid.NewGuid():N}");
        db.Tenants.Add(company);
        await db.SaveChangesAsync();
        return company.Id;
    }

    private static byte[] Png()
    {
        using var bitmap = new SKBitmap(64, 64);
        bitmap.Erase(SKColors.SteelBlue);
        using var image = SKImage.FromBitmap(bitmap);
        using var data = image.Encode(SKEncodedImageFormat.Png, 100);
        return data.ToArray();
    }
}
