using System.Linq.Expressions;
using Ats.Modules.CandidateAccounts.Application;
using Ats.Modules.CandidateAccounts.Domain;
using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.CandidateAccounts.Infrastructure;

public sealed class CandidateResumeService : ICandidateResumeService
{
    private readonly CandidateAccountsDbContext _db;

    public CandidateResumeService(CandidateAccountsDbContext db) => _db = db;

    public Task<Result<IReadOnlyList<CandidateEducationDto>>> AddEducationAsync(
        Guid candidateAccountId, EducationDetails details) =>
        ChangeAsync(candidateAccountId, a => a.Educations, CandidateResumeMapping.ToDtos,
            (account, today) =>
            {
                account.AddEducation(details, today);
                return true;
            });

    public Task<Result<IReadOnlyList<CandidateEducationDto>>> ChangeEducationAsync(
        Guid candidateAccountId, Guid educationId, EducationDetails details) =>
        ChangeAsync(candidateAccountId, a => a.Educations, CandidateResumeMapping.ToDtos,
            (account, today) => account.ChangeEducation(educationId, details, today));

    public Task<Result<IReadOnlyList<CandidateEducationDto>>> RemoveEducationAsync(
        Guid candidateAccountId, Guid educationId) =>
        ChangeAsync(candidateAccountId, a => a.Educations, CandidateResumeMapping.ToDtos,
            (account, _) => account.RemoveEducation(educationId));

    public Task<Result<IReadOnlyList<CandidateExperienceDto>>> AddExperienceAsync(
        Guid candidateAccountId, ExperienceDetails details) =>
        ChangeAsync(candidateAccountId, a => a.Experiences, CandidateResumeMapping.ToDtos,
            (account, today) =>
            {
                account.AddExperience(details, today);
                return true;
            });

    public Task<Result<IReadOnlyList<CandidateExperienceDto>>> ChangeExperienceAsync(
        Guid candidateAccountId, Guid experienceId, ExperienceDetails details) =>
        ChangeAsync(candidateAccountId, a => a.Experiences, CandidateResumeMapping.ToDtos,
            (account, today) => account.ChangeExperience(experienceId, details, today));

    public Task<Result<IReadOnlyList<CandidateExperienceDto>>> RemoveExperienceAsync(
        Guid candidateAccountId, Guid experienceId) =>
        ChangeAsync(candidateAccountId, a => a.Experiences, CandidateResumeMapping.ToDtos,
            (account, _) => account.RemoveExperience(experienceId));

    public Task<Result<IReadOnlyList<CandidateCertificateDto>>> AddCertificateAsync(
        Guid candidateAccountId, CertificateDetails details) =>
        ChangeAsync(candidateAccountId, a => a.Certificates, CandidateResumeMapping.ToDtos,
            (account, today) =>
            {
                account.AddCertificate(details, today);
                return true;
            });

    public Task<Result<IReadOnlyList<CandidateCertificateDto>>> ChangeCertificateAsync(
        Guid candidateAccountId, Guid certificateId, CertificateDetails details) =>
        ChangeAsync(candidateAccountId, a => a.Certificates, CandidateResumeMapping.ToDtos,
            (account, today) => account.ChangeCertificate(certificateId, details, today));

    public Task<Result<IReadOnlyList<CandidateCertificateDto>>> RemoveCertificateAsync(
        Guid candidateAccountId, Guid certificateId) =>
        ChangeAsync(candidateAccountId, a => a.Certificates, CandidateResumeMapping.ToDtos,
            (account, _) => account.RemoveCertificate(certificateId));

    // Loads one section, applies the change and returns the section. The change returns false when the
    // entry doesn't exist.
    private Task<Result<IReadOnlyList<TDto>>> ChangeAsync<TEntry, TDto>(
        Guid candidateAccountId,
        Expression<Func<CandidateAccount, IReadOnlyList<TEntry>>> section,
        Func<IEnumerable<TEntry>, IReadOnlyList<TDto>> toDtos,
        Func<CandidateAccount, DateOnly, bool> change) =>
        ConflictRetry.RunAsync(_db, async () =>
        {
            var account = await _db.CandidateAccounts
                .Include(section)
                .FirstOrDefaultAsync(c => c.Id == candidateAccountId);
            if (account is null)
                return Result.Failure<IReadOnlyList<TDto>>(CandidateProfileErrors.NotFound);

            try
            {
                if (!change(account, Today()))
                    return Result.Failure<IReadOnlyList<TDto>>(CandidateProfileErrors.EntryNotFound);
            }
            catch (Exception violation) when (violation is ArgumentException or InvalidOperationException)
            {
                // A broken rule or a full section is a 400, not a 500.
                return Result.Failure<IReadOnlyList<TDto>>(CandidateProfileErrors.InvalidData(violation.Message));
            }

            await _db.SaveChangesAsync();
            return Result.Success(toDtos(section.Compile()(account)));
        });

    // The date in the time zone furthest ahead (UTC+14), so a candidate east of UTC can pick a month that
    // has started for them but not yet in UTC.
    private static DateOnly Today() => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(14));
}
