using Asp.Versioning;
using Ats.Modules.CandidateAccounts.Application;
using Ats.Modules.CandidateAccounts.Domain;
using Ats.Shared.Kernel;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Ats.Modules.CandidateAccounts.Api;

// Every call answers with the section's entries in display order.
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/candidate/profile")]
[Authorize(Policy = Policies.CandidateOnly)]
public sealed class CandidateResumeController : ControllerBase
{
    private readonly ICandidateResumeService _resumeService;
    private readonly ICurrentUser _currentUser;

    public CandidateResumeController(ICandidateResumeService resumeService, ICurrentUser currentUser)
    {
        _resumeService = resumeService;
        _currentUser = currentUser;
    }

    // Text fields are nullable so a missing one gets the domain's message instead of a model-binding error.
    public sealed record EducationRequest(
        EducationLevel Level, string? School, string? Department, DateOnly StartedOn, DateOnly? EndedOn);

    public sealed record ExperienceRequest(string? Company, string? Position, DateOnly StartedOn, DateOnly? EndedOn);

    public sealed record CertificateRequest(string? Name, string? Issuer, DateOnly IssuedOn);

    [HttpPost("educations")]
    public Task<IActionResult> AddEducation(EducationRequest request) =>
        RunAsync(id => _resumeService.AddEducationAsync(id, ToDetails(request)));

    [HttpPut("educations/{educationId:guid}")]
    public Task<IActionResult> ChangeEducation(Guid educationId, EducationRequest request) =>
        RunAsync(id => _resumeService.ChangeEducationAsync(id, educationId, ToDetails(request)));

    [HttpDelete("educations/{educationId:guid}")]
    public Task<IActionResult> RemoveEducation(Guid educationId) =>
        RunAsync(id => _resumeService.RemoveEducationAsync(id, educationId));

    [HttpPost("experiences")]
    public Task<IActionResult> AddExperience(ExperienceRequest request) =>
        RunAsync(id => _resumeService.AddExperienceAsync(id, ToDetails(request)));

    [HttpPut("experiences/{experienceId:guid}")]
    public Task<IActionResult> ChangeExperience(Guid experienceId, ExperienceRequest request) =>
        RunAsync(id => _resumeService.ChangeExperienceAsync(id, experienceId, ToDetails(request)));

    [HttpDelete("experiences/{experienceId:guid}")]
    public Task<IActionResult> RemoveExperience(Guid experienceId) =>
        RunAsync(id => _resumeService.RemoveExperienceAsync(id, experienceId));

    [HttpPost("certificates")]
    public Task<IActionResult> AddCertificate(CertificateRequest request) =>
        RunAsync(id => _resumeService.AddCertificateAsync(id, ToDetails(request)));

    [HttpPut("certificates/{certificateId:guid}")]
    public Task<IActionResult> ChangeCertificate(Guid certificateId, CertificateRequest request) =>
        RunAsync(id => _resumeService.ChangeCertificateAsync(id, certificateId, ToDetails(request)));

    [HttpDelete("certificates/{certificateId:guid}")]
    public Task<IActionResult> RemoveCertificate(Guid certificateId) =>
        RunAsync(id => _resumeService.RemoveCertificateAsync(id, certificateId));

    private async Task<IActionResult> RunAsync<T>(Func<Guid, Task<Result<T>>> change)
    {
        if (_currentUser.UserId is not { } candidateAccountId)
            return Unauthorized();

        var result = await change(candidateAccountId);

        if (result.IsSuccess)
            return Ok(result.Value);

        var body = new { result.Error.Code, result.Error.Message };
        return result.Error == CandidateProfileErrors.NotFound || result.Error == CandidateProfileErrors.EntryNotFound
            ? NotFound(body)
            : BadRequest(body);
    }

    private static EducationDetails ToDetails(EducationRequest request) =>
        new(request.Level, request.School, request.Department, request.StartedOn, request.EndedOn);

    private static ExperienceDetails ToDetails(ExperienceRequest request) =>
        new(request.Company, request.Position, request.StartedOn, request.EndedOn);

    private static CertificateDetails ToDetails(CertificateRequest request) =>
        new(request.Name, request.Issuer, request.IssuedOn);
}
