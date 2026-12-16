using Ats.Modules.Tenants.Application;
using Ats.Shared.Kernel;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Ats.Modules.Tenants.Api;

// Served by the API, so the storage bucket stays private. Not under /api, so the API's own CSP isn't
// added; the action sets one for images.
[ApiController]
[AllowAnonymous]
[EnableRateLimiting(RateLimitPolicies.PublicAsset)]
[Route("public/companies/{slug}/logo/{logoId}")]
public sealed class PublicCompanyLogoController : ControllerBase
{
    // The id changes with every upload, so one URL always means the same image.
    private const string CacheForever = "public, max-age=31536000, immutable";

    // Opened on its own, the image is a document of its own; this keeps that document inert.
    private const string InertDocumentPolicy = "default-src 'none'; sandbox";

    private readonly ITenantLogoService _logoService;

    public PublicCompanyLogoController(ITenantLogoService logoService) => _logoService = logoService;

    [HttpGet]
    public async Task<IActionResult> Get(string slug, string logoId)
    {
        var logo = await _logoService.GetPublicLogoAsync(slug, logoId, HttpContext.RequestAborted);
        if (logo is null)
            return NotFound();

        Response.Headers.CacheControl = CacheForever;
        Response.Headers.ContentSecurityPolicy = InertDocumentPolicy;
        return File(logo, TenantLogoRules.StoredContentType);
    }
}
