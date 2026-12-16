using Ats.Shared.Kernel;

namespace Ats.Modules.Tenants.Application;

// Version is the profile's: a logo change is a profile save, so a form loaded before someone else's
// save gets a 409 here too.
public sealed record UploadTenantLogoRequest(byte[] Content, uint Version);

public interface ITenantLogoService
{
    Task<Result<TenantProfileDto>> UploadAsync(
        UploadTenantLogoRequest request, CancellationToken cancellationToken = default);

    Task<Result<TenantProfileDto>> RemoveAsync(uint version, CancellationToken cancellationToken = default);

    // Null when the company has no logo or the id belongs to one it replaced.
    Task<byte[]?> GetPublicLogoAsync(string slug, string logoId, CancellationToken cancellationToken = default);
}

public static class TenantLogoRules
{
    public const long MaxFileSizeBytes = 2 * 1024 * 1024;

    // Checked from the file header before decoding, so a small file can't claim a huge canvas.
    public const int MaxSourceDimension = 4096;

    // What the stored copy is scaled down to fit; the largest place it shows is about 80 px.
    public const int StoredMaxDimension = 512;

    public const string StoredContentType = "image/png";
}

public static class TenantLogoErrors
{
    public static readonly Error Empty = new("logo.empty", "The file is empty.");

    public static readonly Error TooLarge = new("logo.too_large", $"The logo must be {TenantLogoRules.MaxFileSizeBytes / (1024 * 1024)} MB or smaller.");

    public static readonly Error UnsupportedType =
        new("logo.unsupported_type", "Only PNG, JPEG and WebP images are accepted.");

    public static readonly Error DimensionsTooLarge =
        new("logo.dimensions_too_large",
            $"The image must be {TenantLogoRules.MaxSourceDimension} x {TenantLogoRules.MaxSourceDimension} pixels or smaller.");

    public static readonly Error Unreadable = new("logo.unreadable", "The image could not be read.");
}
