using System.Security.Claims;
using Asp.Versioning;
using Ats.Modules.Jobs.Application.Jobs;
using Ats.Shared.Kernel;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Ats.Modules.Jobs.Api;

[ApiController]
[Authorize]
[Route("api/v{version:apiVersion}/jobs")]
[ApiVersion("1.0")]
public sealed class JobsController : ControllerBase
{
    private readonly ISender _sender;

    public JobsController(ISender sender)
    {
        _sender = sender;
    }

    [HttpPost]
    [Authorize(Policy = Policies.CanManageJobs)]
    public async Task<IActionResult> Create(CreateJobBody body)
    {
        // The author comes from the token ('sub' is mapped to NameIdentifier), never from the client.
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var createdBy))
            return Unauthorized();

        var command = new CreateJobCommand(
            body.Title, body.Description, body.Department, body.City, body.Country,
            body.EmploymentType, body.ExperienceLevel, body.WorkArrangement,
            body.SalaryMin, body.SalaryMax, body.SalaryCurrency, createdBy, body.Benefits);

        var result = await _sender.Send(command);
        return result.IsSuccess
            ? CreatedAtAction(nameof(GetById), new { id = result.Value }, new { id = result.Value })
            : BadRequest(new { result.Error.Code, result.Error.Message });
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = Policies.CanViewJobs)]
    public async Task<IActionResult> GetById(Guid id)
    {
        var result = await _sender.Send(new GetJobByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Value)
            : NotFound(new { result.Error.Code, result.Error.Message });
    }

    [HttpGet]
    [Authorize(Policy = Policies.CanViewJobs)]
    public async Task<IActionResult> List(
        [FromQuery] int page = 1, [FromQuery] int pageSize = 20,
        [FromQuery] string? status = null, [FromQuery] string? search = null)
    {
        var result = await _sender.Send(new ListJobsQuery(page, pageSize, status, search));
        return Ok(result.Value);
    }

    [HttpPost("{id:guid}/publish")]
    [Authorize(Policy = Policies.CanManageJobs)]
    public async Task<IActionResult> Publish(Guid id)
    {
        var result = await _sender.Send(new PublishJobCommand(id));
        return result.IsSuccess
            ? NoContent()
            : BadRequest(new { result.Error.Code, result.Error.Message });
    }

    [HttpPost("{id:guid}/close")]
    [Authorize(Policy = Policies.CanManageJobs)]
    public async Task<IActionResult> Close(Guid id, CloseJobBody body)
    {
        var result = await _sender.Send(new CloseJobCommand(id, body.Reason));
        return result.IsSuccess
            ? NoContent()
            : BadRequest(new { result.Error.Code, result.Error.Message });
    }

    [HttpPost("{id:guid}/republish")]
    [Authorize(Policy = Policies.CanManageJobs)]
    public async Task<IActionResult> Republish(Guid id)
    {
        var result = await _sender.Send(new RepublishJobCommand(id));
        return result.IsSuccess
            ? NoContent()
            : BadRequest(new { result.Error.Code, result.Error.Message });
    }

    [HttpPost("{id:guid}/archive")]
    [Authorize(Policy = Policies.CanManageJobs)]
    public async Task<IActionResult> Archive(Guid id)
    {
        var result = await _sender.Send(new ArchiveJobCommand(id));
        return result.IsSuccess
            ? NoContent()
            : BadRequest(new { result.Error.Code, result.Error.Message });
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = Policies.CanManageJobs)]
    public async Task<IActionResult> Update(Guid id, UpdateJobBody body)
    {
        var command = new UpdateJobCommand(
            id, body.Title, body.Description, body.Department, body.City, body.Country,
            body.EmploymentType, body.ExperienceLevel, body.WorkArrangement,
            body.SalaryMin, body.SalaryMax, body.SalaryCurrency, body.Version, body.Benefits);

        var result = await _sender.Send(command);
        return result.IsSuccess
            ? NoContent()
            : BadRequest(new { result.Error.Code, result.Error.Message });
    }

    // No CreatedBy here, so the client can't set the author.
    public sealed record CreateJobBody(
        string Title, string Description, string Department, string City, string? Country,
        Ats.Modules.Jobs.Domain.EmploymentType EmploymentType,
        Ats.Modules.Jobs.Domain.ExperienceLevel ExperienceLevel,
        Ats.Modules.Jobs.Domain.WorkArrangement WorkArrangement,
        decimal? SalaryMin, decimal? SalaryMax, string? SalaryCurrency,
        IReadOnlyList<Ats.Modules.Jobs.Domain.JobBenefit>? Benefits = null);

    public sealed record CloseJobBody(Ats.Modules.Jobs.Domain.JobCloseReason? Reason);

    public sealed record UpdateJobBody(
        string Title, string Description, string Department, string City, string? Country,
        Ats.Modules.Jobs.Domain.EmploymentType EmploymentType,
        Ats.Modules.Jobs.Domain.ExperienceLevel ExperienceLevel,
        Ats.Modules.Jobs.Domain.WorkArrangement WorkArrangement,
        decimal? SalaryMin, decimal? SalaryMax, string? SalaryCurrency, uint Version,
        IReadOnlyList<Ats.Modules.Jobs.Domain.JobBenefit>? Benefits = null);
}
