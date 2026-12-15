using Ats.Modules.CandidateAccounts.Application;
using Ats.Shared.Contracts.CandidateAccounts;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.CandidateAccounts.Infrastructure;

public sealed class CandidateProfileReader : ICandidateProfileReader
{
    private readonly CandidateAccountsDbContext _db;

    public CandidateProfileReader(CandidateAccountsDbContext db)
    {
        _db = db;
    }

    public async Task<CandidateProfileForCompany?> GetForCompanyAsync(
        Guid candidateAccountId, CancellationToken ct = default)
    {
        var account = await _db.CandidateAccounts
            .AsNoTracking()
            .IncludeResume()
            .FirstOrDefaultAsync(a => a.Id == candidateAccountId, ct);
        if (account is null || !account.SharesProfile)
            return null;

        // Sorted by the same mapping as the candidate's own page, so both see the same order.
        return new CandidateProfileForCompany(
            account.FirstName,
            account.LastName,
            account.AgeOn(DateOnly.FromDateTime(DateTime.UtcNow)),
            account.Country,
            account.City,
            account.MilitaryStatus?.ToString(),
            account.DrivingLicenses.Select(licenseClass => licenseClass.ToString()).ToList(),
            CandidateResumeMapping.ToDtos(account.Educations)
                .Select(e => new ProfileEducation(e.Level.ToString(), e.School, e.Department, e.StartedOn, e.EndedOn))
                .ToList(),
            CandidateResumeMapping.ToDtos(account.Experiences)
                .Select(e => new ProfileExperience(e.Company, e.Position, e.StartedOn, e.EndedOn))
                .ToList(),
            CandidateResumeMapping.ToDtos(account.Certificates)
                .Select(c => new ProfileCertificate(c.Name, c.Issuer, c.IssuedOn))
                .ToList());
    }
}
