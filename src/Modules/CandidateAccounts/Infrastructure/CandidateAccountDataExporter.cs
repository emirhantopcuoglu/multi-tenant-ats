using Ats.Modules.CandidateAccounts.Application;
using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.CandidateAccounts.Infrastructure;

public sealed class CandidateAccountDataExporter : ICandidateDataExporter
{
    private readonly CandidateAccountsDbContext _db;

    public CandidateAccountDataExporter(CandidateAccountsDbContext db) => _db = db;

    public string Section => "account";

    // Mapped in memory so an empty military status stays null instead of becoming "".
    public async Task<object> ExportAsync(Guid candidateAccountId, CancellationToken cancellationToken = default)
    {
        var account = await _db.CandidateAccounts
            .AsNoTracking()
            .IncludeResume()
            .SingleAsync(a => a.Id == candidateAccountId, cancellationToken);

        return new
        {
            account.Id,
            account.Email,
            account.FirstName,
            account.LastName,
            account.PhoneNumber,
            account.Country,
            account.City,
            account.BirthDate,
            MilitaryStatus = account.MilitaryStatus?.ToString(),
            DrivingLicenses = account.DrivingLicenses.Select(licenseClass => licenseClass.ToString()).ToList(),
            account.CoverLetter,
            Educations = CandidateResumeMapping.ToDtos(account.Educations)
                .Select(e => new { Level = e.Level.ToString(), e.School, e.Department, e.StartedOn, e.EndedOn })
                .ToList(),
            Experiences = CandidateResumeMapping.ToDtos(account.Experiences)
                .Select(e => new { e.Company, e.Position, e.StartedOn, e.EndedOn })
                .ToList(),
            Certificates = CandidateResumeMapping.ToDtos(account.Certificates)
                .Select(c => new { c.Name, c.Issuer, c.IssuedOn })
                .ToList(),
            account.PreferredLanguage,
            account.CvFileName,
            account.CvUploadedAtUtc,
            Status = account.Status.ToString(),
            account.CreatedAtUtc,
            account.EmailVerifiedAtUtc,
            account.ConsentVersion,
            account.ConsentAcceptedAtUtc
        };
    }
}
