using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Tenants.Domain;
using Ats.Modules.Tenants.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using SkiaSharp;

namespace Ats.Api.IntegrationTests.Tenants;

// Upload through the real pipeline and MinIO, then read it back the way a candidate's browser would.
[Collection(ApiTestCollection.Name)]
public sealed class CompanyLogoApiTests
{
    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    private readonly AtsApiFactory _factory;

    public CompanyLogoApiTests(AtsApiFactory factory) => _factory = factory;

    [Fact]
    public async Task an_uploaded_logo_should_be_served_as_an_inert_cacheable_png()
    {
        // Arrange
        var (tenantId, slug) = await SeedCompanyAsync();
        var admin = await CompanyClientAsync(Roles.Admin, tenantId);

        // Act: a JPEG that claims to be a PNG; the content decides, not the label
        using var upload = await admin.PutAsync(
            "/api/v1/tenant/profile/logo", LogoForm(Jpeg(), await VersionAsync(admin), "image/png"));
        var profile = await upload.Content.ReadFromJsonAsync<ProfileResponse>();
        using var logo = await _factory.CreateClient().GetAsync($"/public/companies/{slug}/logo/{profile!.LogoId}");

        // Assert
        Assert.Equal(HttpStatusCode.OK, upload.StatusCode);
        Assert.Equal(HttpStatusCode.OK, logo.StatusCode);
        Assert.Equal("image/png", logo.Content.Headers.ContentType?.MediaType);
        Assert.True((await logo.Content.ReadAsByteArrayAsync()).AsSpan().StartsWith(PngSignature));
        Assert.Contains("immutable", logo.Headers.CacheControl?.ToString());
        Assert.Equal("default-src 'none'; sandbox", Assert.Single(logo.Headers.GetValues("Content-Security-Policy")));
        Assert.Equal("nosniff", Assert.Single(logo.Headers.GetValues("X-Content-Type-Options")));
    }

    [Fact]
    public async Task an_svg_sent_as_a_png_should_be_refused()
    {
        // Arrange
        var (tenantId, _) = await SeedCompanyAsync();
        var admin = await CompanyClientAsync(Roles.Admin, tenantId);
        var svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" onload=\"alert(1)\"/>"u8.ToArray();

        // Act
        using var upload = await admin.PutAsync(
            "/api/v1/tenant/profile/logo", LogoForm(svg, await VersionAsync(admin), "image/png"));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, upload.StatusCode);
        Assert.Equal("logo.unsupported_type", (await upload.Content.ReadFromJsonAsync<ErrorResponse>())!.Code);
    }

    [Fact]
    public async Task a_recruiter_should_not_change_the_logo()
    {
        // Arrange
        var (tenantId, _) = await SeedCompanyAsync();
        var recruiter = await CompanyClientAsync(Roles.Recruiter, tenantId);

        // Act
        using var upload = await recruiter.PutAsync("/api/v1/tenant/profile/logo", LogoForm(Jpeg(), 0, "image/jpeg"));

        // Assert
        Assert.Equal(HttpStatusCode.Forbidden, upload.StatusCode);
    }

    [Fact]
    public async Task an_unknown_logo_id_should_be_a_404()
    {
        var (_, slug) = await SeedCompanyAsync();

        using var logo = await _factory.CreateClient().GetAsync($"/public/companies/{slug}/logo/{Guid.NewGuid():N}");

        Assert.Equal(HttpStatusCode.NotFound, logo.StatusCode);
    }

    // Its own IP, so the tight upload limit isn't shared with other tests.
    private async Task<HttpClient> CompanyClientAsync(string role, Guid tenantId)
    {
        var (client, _) = await _factory.CreateCompanyClientAsync(role, tenantId);
        client.DefaultRequestHeaders.Add(
            ExternalClientIpStartupFilter.ClientIpHeader, ExternalClientIpStartupFilter.NextClientIp());
        return client;
    }

    private static async Task<uint> VersionAsync(HttpClient admin) =>
        (await admin.GetFromJsonAsync<ProfileResponse>("/api/v1/tenant/profile"))!.Version;

    private static MultipartFormDataContent LogoForm(byte[] content, uint version, string contentType)
    {
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        return new MultipartFormDataContent
        {
            { file, "file", "logo.png" },
            { new StringContent(version.ToString()), "version" },
        };
    }

    private static byte[] Jpeg()
    {
        using var bitmap = new SKBitmap(300, 120);
        bitmap.Erase(SKColors.DarkOrange);
        using var image = SKImage.FromBitmap(bitmap);
        using var data = image.Encode(SKEncodedImageFormat.Jpeg, 90);
        return data.ToArray();
    }

    private async Task<(Guid TenantId, string Slug)> SeedCompanyAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<TenantsDbContext>();
        var company = Tenant.Create("Acme", $"acme-{Guid.NewGuid():N}"[..20]);
        db.Tenants.Add(company);
        await db.SaveChangesAsync();
        return (company.Id, company.Slug);
    }

    private sealed record ProfileResponse(string? LogoId, uint Version);

    private sealed record ErrorResponse(string Code);
}
