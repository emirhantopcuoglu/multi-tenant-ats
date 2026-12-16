using Asp.Versioning;
using Ats.Modules.Tenants.Application;
using Ats.Shared.Kernel;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Ats.Modules.Tenants.Api;

// Admin-only, like the rest of the profile. Each call answers with the whole profile and its new version.
[ApiController]
[ApiVersion("1.0")]
[Authorize(Policy = Policies.CanManageTenant)]
[Route("api/v{version:apiVersion}/tenant/profile/logo")]
public sealed class TenantLogoController : ControllerBase
{
    private readonly ITenantLogoService _logoService;

    public TenantLogoController(ITenantLogoService logoService) => _logoService = logoService;

    // Decoding an image costs far more than a normal request, hence the tight per-IP budget.
    [HttpPut]
    [EnableRateLimiting(RateLimitPolicies.PerIp)]
    [RequestSizeLimit(TenantLogoRules.MaxFileSizeBytes + 64 * 1024)] // file + multipart overhead
    public async Task<IActionResult> Upload([FromForm] IFormFile? file, [FromForm] uint version)
    {
        if (file is null || file.Length == 0)
            return BadRequest(ToProblem(TenantLogoErrors.Empty));
        if (file.Length > TenantLogoRules.MaxFileSizeBytes)
            return BadRequest(ToProblem(TenantLogoErrors.TooLarge));

        // The file name and Content-Type are the client's word, so neither is read.
        using var buffer = new MemoryStream((int)file.Length);
        await file.CopyToAsync(buffer, HttpContext.RequestAborted);

        var result = await _logoService.UploadAsync(
            new UploadTenantLogoRequest(buffer.ToArray(), version), HttpContext.RequestAborted);
        return ToResponse(result);
    }

    [HttpDelete]
    public async Task<IActionResult> Remove([FromQuery] uint version)
    {
        var result = await _logoService.RemoveAsync(version, HttpContext.RequestAborted);
        return ToResponse(result);
    }

    private IActionResult ToResponse(Result<TenantProfileDto> result)
    {
        if (result.IsSuccess)
            return Ok(result.Value);

        return result.Error == TenantProfileErrors.TenantNotFound
            ? NotFound(ToProblem(result.Error))
            : BadRequest(ToProblem(result.Error));
    }

    private static object ToProblem(Error error) => new { error.Code, error.Message };
}
