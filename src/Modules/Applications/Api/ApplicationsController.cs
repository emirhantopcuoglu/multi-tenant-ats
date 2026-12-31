using Asp.Versioning;
using Ats.Modules.Applications.Application.Applications;
using Ats.Shared.Kernel;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Ats.Modules.Applications.Api;

[ApiController]
[Authorize]
[Route("api/v{version:apiVersion}/applications")]
[ApiVersion("1.0")]
public sealed class ApplicationsController : ControllerBase
{
    private readonly ISender _sender;

    public ApplicationsController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    [Authorize(Policy = Policies.CanViewApplications)]
    public async Task<IActionResult> List(
        [FromQuery] Guid? jobId = null, [FromQuery] Guid? stageId = null,
        [FromQuery] string? status = null, [FromQuery] string? search = null,
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        var result = await _sender.Send(
            new ListApplicationsQuery(jobId, stageId, status, search, page, pageSize));
        return Ok(result.Value);
    }

    // The company's own response rate, for its progress card. Never public.
    [HttpGet("response-rate")]
    [Authorize(Policy = Policies.CanViewApplications)]
    public async Task<IActionResult> GetResponseRate()
    {
        var result = await _sender.Send(new GetResponseRateQuery(DateTime.UtcNow));
        return Ok(result.Value);
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = Policies.CanViewApplications)]
    public async Task<IActionResult> GetById(Guid id)
    {
        var result = await _sender.Send(new GetApplicationByIdQuery(id));
        if (!result.IsSuccess)
            return NotFound(new { result.Error.Code, result.Error.Message });

        // Records the first view for the candidate. Best-effort; it never fails the request.
        await _sender.Send(new MarkApplicationViewedCommand(id));

        return Ok(result.Value);
    }

    [HttpGet("{id:guid}/cv-download-url")]
    [Authorize(Policy = Policies.CanViewApplications)]
    public async Task<IActionResult> GetCvDownloadUrl(Guid id)
    {
        var result = await _sender.Send(new GetCvDownloadUrlQuery(id));
        if (!result.IsSuccess)
            return NotFound(new { result.Error.Code, result.Error.Message });

        // Records the first CV download for the candidate. Best-effort, like the view above.
        await _sender.Send(new MarkCvDownloadedCommand(id));

        return Ok(result.Value);
    }

    // 404 for both a missing application and a profile the candidate doesn't share; the error code tells
    // them apart.
    [HttpGet("{id:guid}/candidate-profile")]
    [Authorize(Policy = Policies.CanViewApplications)]
    public async Task<IActionResult> GetCandidateProfile(Guid id)
    {
        var result = await _sender.Send(new GetApplicationCandidateProfileQuery(id));
        if (!result.IsSuccess)
            return NotFound(new { result.Error.Code, result.Error.Message });

        // Records the first profile view for the candidate. Best-effort, like the view above.
        await _sender.Send(new MarkProfileViewedCommand(id));

        return Ok(result.Value);
    }

    [HttpGet("{id:guid}/activities")]
    [Authorize(Policy = Policies.CanViewApplications)]
    public async Task<IActionResult> GetActivities(Guid id, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        var result = await _sender.Send(new GetApplicationActivityQuery(id, page, pageSize));
        return result.IsSuccess
            ? Ok(result.Value)
            : NotFound(new { result.Error.Code, result.Error.Message });
    }

    [HttpGet("{id:guid}/cv-parse-result")]
    [Authorize(Policy = Policies.CanViewApplications)]
    public async Task<IActionResult> GetCvParseResult(Guid id)
    {
        // 404 for a missing application, a CV that isn't shared and one not parsed yet; the error code
        // tells them apart.
        var result = await _sender.Send(new GetCvParseResultQuery(id));
        return result.IsSuccess
            ? Ok(result.Value)
            : NotFound(new { result.Error.Code, result.Error.Message });
    }

    [HttpPost("{id:guid}/move-stage")]
    [Authorize(Policy = Policies.CanManageApplications)]
    public async Task<IActionResult> MoveStage(Guid id, MoveStageBody body)
    {
        var result = await _sender.Send(new MoveApplicationStageCommand(id, body.TargetStageId));
        return result.IsSuccess ? NoContent() : MapFailure(result.Error);
    }

    [HttpPost("{id:guid}/correct-stage")]
    [Authorize(Policy = Policies.CanManageApplications)]
    public async Task<IActionResult> CorrectStage(Guid id, CorrectStageBody body)
    {
        var result = await _sender.Send(new CorrectApplicationStageCommand(id, body.TargetStageId, body.Reason));
        return result.IsSuccess ? NoContent() : MapFailure(result.Error);
    }

    [HttpPost("{id:guid}/reject")]
    [Authorize(Policy = Policies.CanManageApplications)]
    public async Task<IActionResult> Reject(Guid id, RejectBody body)
    {
        var result = await _sender.Send(new RejectApplicationCommand(id, body.Reason));
        return result.IsSuccess ? NoContent() : MapFailure(result.Error);
    }

    [HttpPost("{id:guid}/hire")]
    [Authorize(Policy = Policies.CanManageApplications)]
    public async Task<IActionResult> Hire(Guid id)
    {
        var result = await _sender.Send(new HireApplicationCommand(id));
        return result.IsSuccess ? NoContent() : MapFailure(result.Error);
    }

    private IActionResult MapFailure(Error error) => error.Code switch
    {
        "application.not_found" => NotFound(new { error.Code, error.Message }),
        _ => BadRequest(new { error.Code, error.Message })
    };

    public sealed record MoveStageBody(Guid TargetStageId);
    public sealed record CorrectStageBody(Guid TargetStageId, string Reason);
    public sealed record RejectBody(string Reason);
}
