namespace Ats.Shared.Contracts.CandidateAccounts;

// What a company sees of the profile of someone who applied. Age instead of the birth date; no contact
// details, CV or cover letter, since the application has its own. Enum values travel as their names
// because the CandidateAccounts enums stay inside that module. Entries come in display order.
public sealed record CandidateProfileForCompany(
    string FirstName,
    string LastName,
    int? Age,
    string? Country,
    string? City,
    string? MilitaryStatus,
    IReadOnlyList<string> DrivingLicenses,
    IReadOnlyList<ProfileEducation> Educations,
    IReadOnlyList<ProfileExperience> Experiences,
    IReadOnlyList<ProfileCertificate> Certificates);

public sealed record ProfileEducation(
    string Level, string School, string? Department, DateOnly StartedOn, DateOnly? EndedOn);

public sealed record ProfileExperience(string Company, string Position, DateOnly StartedOn, DateOnly? EndedOn);

public sealed record ProfileCertificate(string Name, string Issuer, DateOnly IssuedOn);

public interface ICandidateProfileReader
{
    // Null unless the account is active or frozen: an account being deleted no longer shares its profile.
    Task<CandidateProfileForCompany?> GetForCompanyAsync(Guid candidateAccountId, CancellationToken ct = default);
}
