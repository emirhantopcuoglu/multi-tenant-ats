using System.Buffers.Binary;
using System.Text;
using Ats.Modules.Tenants.Application;
using Ats.Modules.Tenants.Infrastructure;
using SkiaSharp;

namespace Ats.UnitTests.Tenants;

public class LogoImageTests
{
    [Fact]
    public void should_store_a_jpeg_as_a_png()
    {
        var result = LogoImage.Normalize(Image(200, 100, SKEncodedImageFormat.Jpeg));

        Assert.True(result.IsSuccess);
        Assert.Equal(SKEncodedImageFormat.Png, Decode(result.Value).Format);
    }

    [Fact]
    public void should_accept_webp()
    {
        Assert.True(LogoImage.Normalize(Image(64, 64, SKEncodedImageFormat.Webp)).IsSuccess);
    }

    [Fact]
    public void should_scale_a_large_image_down_to_fit_the_stored_size()
    {
        var result = LogoImage.Normalize(Image(1200, 600, SKEncodedImageFormat.Png));

        var stored = Decode(result.Value);
        Assert.Equal(TenantLogoRules.StoredMaxDimension, stored.Width);
        Assert.Equal(TenantLogoRules.StoredMaxDimension / 2, stored.Height);
    }

    [Fact]
    public void should_keep_a_small_image_at_its_own_size()
    {
        var stored = Decode(LogoImage.Normalize(Image(120, 40, SKEncodedImageFormat.Png)).Value);

        Assert.Equal((120, 40), (stored.Width, stored.Height));
    }

    [Fact]
    public void should_keep_a_transparent_background_transparent()
    {
        var stored = LogoImage.Normalize(Image(100, 100, SKEncodedImageFormat.Png));

        using var bitmap = SKBitmap.Decode(stored.Value);
        Assert.Equal(0, bitmap.GetPixel(0, 0).Alpha);
    }

    // A PNG with a page glued on after its last chunk still decodes, which is what makes it a polyglot.
    [Fact]
    public void should_drop_anything_appended_after_the_image_data()
    {
        var polyglot = Image(50, 50, SKEncodedImageFormat.Png)
            .Concat(Encoding.ASCII.GetBytes("<html><script>alert(1)</script></html>"))
            .ToArray();

        var result = LogoImage.Normalize(polyglot);

        Assert.True(result.IsSuccess);
        Assert.DoesNotContain("<script>", Encoding.ASCII.GetString(result.Value));
    }

    [Fact]
    public void should_drop_metadata_such_as_location_tags()
    {
        var jpeg = WithExifSegment(Image(80, 80, SKEncodedImageFormat.Jpeg), "GPS 41.0082 N 28.9784 E");

        var result = LogoImage.Normalize(jpeg);

        Assert.True(result.IsSuccess);
        var stored = Encoding.ASCII.GetString(result.Value);
        Assert.DoesNotContain("Exif", stored);
        Assert.DoesNotContain("41.0082", stored);
    }

    [Theory]
    [InlineData("<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>")] // SVG renamed .png
    [InlineData("GIF89a\u0001\u0000\u0001\u0000")]
    [InlineData("BM\u0000\u0000\u0000\u0000")]
    [InlineData("%PDF-1.7")]
    public void should_refuse_a_file_that_is_not_png_jpeg_or_webp(string content)
    {
        var result = LogoImage.Normalize(Encoding.ASCII.GetBytes(content));

        Assert.Equal(TenantLogoErrors.UnsupportedType, result.Error);
    }

    [Fact]
    public void should_refuse_a_png_signature_followed_by_junk()
    {
        var junk = Image(10, 10, SKEncodedImageFormat.Png).Take(8).Concat(new byte[200]).ToArray();

        Assert.Equal(TenantLogoErrors.Unreadable, LogoImage.Normalize(junk).Error);
    }

    [Fact]
    public void should_refuse_a_truncated_image()
    {
        var png = Image(300, 300, SKEncodedImageFormat.Png);

        var result = LogoImage.Normalize(png[..(png.Length / 2)]);

        Assert.Equal(TenantLogoErrors.Unreadable, result.Error);
    }

    // A few hundred bytes that claim 20000 x 20000 pixels would need 1.6 GB once decoded.
    [Fact]
    public void should_refuse_a_huge_canvas_from_the_header_alone()
    {
        var result = LogoImage.Normalize(PngHeaderClaiming(20_000, 20_000));

        Assert.Equal(TenantLogoErrors.DimensionsTooLarge, result.Error);
    }

    [Fact]
    public void should_refuse_an_empty_or_oversized_file()
    {
        Assert.Equal(TenantLogoErrors.Empty, LogoImage.Normalize([]).Error);
        Assert.Equal(
            TenantLogoErrors.TooLarge,
            LogoImage.Normalize(new byte[TenantLogoRules.MaxFileSizeBytes + 1]).Error);
    }

    // A red square on a transparent canvas, so the corners stay see-through.
    private static byte[] Image(int width, int height, SKEncodedImageFormat format)
    {
        using var bitmap = new SKBitmap(new SKImageInfo(width, height, SKColorType.Rgba8888, SKAlphaType.Premul));
        using (var canvas = new SKCanvas(bitmap))
        {
            canvas.Clear(SKColors.Transparent);
            using var paint = new SKPaint { Color = SKColors.Red };
            canvas.DrawRect(width / 4f, height / 4f, width / 2f, height / 2f, paint);
        }

        using var image = SKImage.FromBitmap(bitmap);
        using var data = image.Encode(format, 90);
        return data.ToArray();
    }

    private static (SKEncodedImageFormat Format, int Width, int Height) Decode(byte[] content)
    {
        using var codec = SKCodec.Create(SKData.CreateCopy(content));
        return (codec.EncodedFormat, codec.Info.Width, codec.Info.Height);
    }

    // An APP1 segment right after the JPEG's start marker, where cameras put EXIF.
    private static byte[] WithExifSegment(byte[] jpeg, string payload)
    {
        var body = Encoding.ASCII.GetBytes("Exif\0\0" + payload);
        var segment = new byte[4 + body.Length];
        segment[0] = 0xFF;
        segment[1] = 0xE1;
        BinaryPrimitives.WriteUInt16BigEndian(segment.AsSpan(2), (ushort)(body.Length + 2));
        body.CopyTo(segment, 4);

        return [.. jpeg[..2], .. segment, .. jpeg[2..]];
    }

    // Signature, an IHDR with the claimed size and a tiny IDAT, each chunk with a valid CRC.
    private static byte[] PngHeaderClaiming(int width, int height)
    {
        var header = new byte[13];
        BinaryPrimitives.WriteInt32BigEndian(header, width);
        BinaryPrimitives.WriteInt32BigEndian(header.AsSpan(4), height);
        header[8] = 8; // bit depth
        header[9] = 6; // RGBA

        byte[] signature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        return [.. signature, .. Chunk("IHDR", header), .. Chunk("IDAT", [0x78, 0x9C, 0x03, 0x00]), .. Chunk("IEND", [])];
    }

    private static byte[] Chunk(string type, byte[] data)
    {
        var typeAndData = Encoding.ASCII.GetBytes(type).Concat(data).ToArray();
        var chunk = new byte[4 + typeAndData.Length + 4];
        BinaryPrimitives.WriteInt32BigEndian(chunk, data.Length);
        typeAndData.CopyTo(chunk, 4);
        BinaryPrimitives.WriteUInt32BigEndian(chunk.AsSpan(4 + typeAndData.Length), Crc32(typeAndData));
        return chunk;
    }

    private static uint Crc32(byte[] bytes)
    {
        var crc = 0xFFFFFFFFu;
        foreach (var value in bytes)
        {
            crc ^= value;
            for (var bit = 0; bit < 8; bit++)
                crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB88320u : crc >> 1;
        }

        return ~crc;
    }
}
