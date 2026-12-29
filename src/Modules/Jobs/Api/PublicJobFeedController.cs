using Ats.Modules.Jobs.Application.Jobs;
using Ats.Shared.Kernel;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Ats.Modules.Jobs.Api;

// Published jobs from every tenant. The literal "public" segment outranks the {slug} route, and
// "public" is a reserved slug.
[ApiController]
[AllowAnonymous]
[EnableRateLimiting(RateLimitPolicies.PublicRead)]
[Route("public/jobs")]
public sealed class PublicJobFeedController : ControllerBase
{
    private readonly ISender _sender;

    public PublicJobFeedController(ISender sender) => _sender = sender;

    // Unparseable filter values are ignored rather than rejected, so a stale shared URL still works.
    [HttpGet]
    public async Task<IActionResult> List(
        [FromQuery] string? search = null,
        [FromQuery] string? employmentType = null,
        [FromQuery] string? experienceLevel = null,
        [FromQuery] string? workArrangement = null,
        [FromQuery] string? country = null,
        [FromQuery(Name = "city")] string[]? cities = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        var result = await _sender.Send(new ListPublicJobFeedQuery(
            page, pageSize, search, employmentType, experienceLevel, workArrangement, country, cities));
        return Ok(result.Value);
    }
}
