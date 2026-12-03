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
