using Ats.Modules.Tenants.Application;
using Ats.Shared.Kernel;
using SkiaSharp;

namespace Ats.Modules.Tenants.Infrastructure;

// Logos are shown to anyone, so the uploaded bytes are never stored. They are decoded and a new PNG is
// drawn from the pixels: anything else in the file (metadata such as GPS tags, a script appended after
// the image data, extra frames) is not carried over.
public static class LogoImage
{
    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly byte[] JpegSignature = [0xFF, 0xD8, 0xFF];
    private static readonly byte[] RiffSignature = "RIFF"u8.ToArray();
    private static readonly byte[] WebpFourCc = "WEBP"u8.ToArray();
    private const int WebpFourCcOffset = 8;

    public static Result<byte[]> Normalize(byte[] content)
    {
        if (content.Length == 0)
            return Result.Failure<byte[]>(TenantLogoErrors.Empty);
        if (content.Length > TenantLogoRules.MaxFileSizeBytes)
            return Result.Failure<byte[]>(TenantLogoErrors.TooLarge);

        // Checked before Skia sees the file, so only these three decoders ever run on upload bytes.
        if (DetectFormat(content) is not { } declaredFormat)
            return Result.Failure<byte[]>(TenantLogoErrors.UnsupportedType);

        using var data = SKData.CreateCopy(content);
        using var codec = SKCodec.Create(data);
        if (codec is null || codec.EncodedFormat != declaredFormat)
            return Result.Failure<byte[]>(TenantLogoErrors.Unreadable);

        // Read from the header; nothing has been decoded yet.
        var source = codec.Info;
        if (source.Width > TenantLogoRules.MaxSourceDimension || source.Height > TenantLogoRules.MaxSourceDimension)
            return Result.Failure<byte[]>(TenantLogoErrors.DimensionsTooLarge);

        using var decoded = Decode(codec);
        var png = decoded is null ? null : EncodeScaledPng(decoded);

        return png is null
            ? Result.Failure<byte[]>(TenantLogoErrors.Unreadable)
            : Result.Success(png);
    }

    private static SKEncodedImageFormat? DetectFormat(ReadOnlySpan<byte> content)
    {
        if (content.StartsWith(PngSignature))
            return SKEncodedImageFormat.Png;
        if (content.StartsWith(JpegSignature))
            return SKEncodedImageFormat.Jpeg;
        if (content.StartsWith(RiffSignature)
            && content.Length >= WebpFourCcOffset + WebpFourCc.Length
            && content.Slice(WebpFourCcOffset, WebpFourCc.Length).SequenceEqual(WebpFourCc))
            return SKEncodedImageFormat.Webp;

        return null;
    }

    // A truncated or corrupt file is refused rather than stored half drawn.
    private static SKBitmap? Decode(SKCodec codec)
    {
        var info = new SKImageInfo(
            codec.Info.Width, codec.Info.Height, SKColorType.Rgba8888, SKAlphaType.Premul, SKColorSpace.CreateSrgb());
        var bitmap = new SKBitmap(info);
        if (codec.GetPixels(info, bitmap.GetPixels()) == SKCodecResult.Success)
            return bitmap;

        bitmap.Dispose();
        return null;
    }

    // Null if Skia can't scale or encode it.
    private static byte[]? EncodeScaledPng(SKBitmap decoded)
    {
        var scale = Math.Min(1.0, (double)TenantLogoRules.StoredMaxDimension / Math.Max(decoded.Width, decoded.Height));
        var width = Math.Max(1, (int)Math.Round(decoded.Width * scale));
        var height = Math.Max(1, (int)Math.Round(decoded.Height * scale));

        using var scaled = decoded.Resize(
            new SKImageInfo(width, height, SKColorType.Rgba8888, SKAlphaType.Premul, SKColorSpace.CreateSrgb()),
            new SKSamplingOptions(SKCubicResampler.Mitchell));
        if (scaled is null)
            return null;

        using var image = SKImage.FromBitmap(scaled);
        using var encoded = image?.Encode(SKEncodedImageFormat.Png, 100);
        return encoded?.ToArray();
    }
}
