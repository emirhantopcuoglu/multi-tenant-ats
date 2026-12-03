using Ats.Modules.CandidateAccounts.Domain;
using Ats.Shared.Kernel;

namespace Ats.Modules.CandidateAccounts.Application;

public sealed record CandidateEducationDto(
    Guid Id, EducationLevel Level, string School, string? Department, DateOnly StartedOn, DateOnly? EndedOn);

public sealed record CandidateExperienceDto(
    Guid Id, string Company, string Position, DateOnly StartedOn, DateOnly? EndedOn);

public sealed record CandidateCertificateDto(Guid Id, string Name, string Issuer, DateOnly IssuedOn);

// Education, experience and certificate entries, one at a time. Each call returns the whole section in
// display order, so the client can replace its copy.
public interface ICandidateResumeService
{
    Task<Result<IReadOnlyList<CandidateEducationDto>>> AddEducationAsync(
        Guid candidateAccountId, EducationDetails details);
    Task<Result<IReadOnlyList<CandidateEducationDto>>> ChangeEducationAsync(
        Guid candidateAccountId, Guid educationId, EducationDetails details);
    Task<Result<IReadOnlyList<CandidateEducationDto>>> RemoveEducationAsync(
        Guid candidateAccountId, Guid educationId);

    Task<Result<IReadOnlyList<CandidateExperienceDto>>> AddExperienceAsync(
        Guid candidateAccountId, ExperienceDetails details);
    Task<Result<IReadOnlyList<CandidateExperienceDto>>> ChangeExperienceAsync(
        Guid candidateAccountId, Guid experienceId, ExperienceDetails details);
    Task<Result<IReadOnlyList<CandidateExperienceDto>>> RemoveExperienceAsync(
        Guid candidateAccountId, Guid experienceId);

    Task<Result<IReadOnlyList<CandidateCertificateDto>>> AddCertificateAsync(
        Guid candidateAccountId, CertificateDetails details);
    Task<Result<IReadOnlyList<CandidateCertificateDto>>> ChangeCertificateAsync(
        Guid candidateAccountId, Guid certificateId, CertificateDetails details);
    Task<Result<IReadOnlyList<CandidateCertificateDto>>> RemoveCertificateAsync(
        Guid candidateAccountId, Guid certificateId);
}

// Current entries first, then the most recent.
public static class CandidateResumeMapping
{
    public static IReadOnlyList<CandidateEducationDto> ToDtos(IEnumerable<CandidateEducation> educations) =>
        educations
            .OrderByDescending(e => e.EndedOn ?? DateOnly.MaxValue)
            .ThenByDescending(e => e.StartedOn)
            .ThenBy(e => e.School)
            .Select(e => new CandidateEducationDto(e.Id, e.Level, e.School, e.Department, e.StartedOn, e.EndedOn))
            .ToList();

    public static IReadOnlyList<CandidateExperienceDto> ToDtos(IEnumerable<CandidateExperience> experiences) =>
        experiences
            .OrderByDescending(e => e.EndedOn ?? DateOnly.MaxValue)
            .ThenByDescending(e => e.StartedOn)
            .ThenBy(e => e.Company)
            .Select(e => new CandidateExperienceDto(e.Id, e.Company, e.Position, e.StartedOn, e.EndedOn))
            .ToList();

    public static IReadOnlyList<CandidateCertificateDto> ToDtos(IEnumerable<CandidateCertificate> certificates) =>
        certificates
            .OrderByDescending(c => c.IssuedOn)
            .ThenBy(c => c.Name)
            .Select(c => new CandidateCertificateDto(c.Id, c.Name, c.Issuer, c.IssuedOn))
            .ToList();
}
