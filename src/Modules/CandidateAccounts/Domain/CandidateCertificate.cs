namespace Ats.Modules.CandidateAccounts.Domain;

public sealed record CertificateDetails(string? Name, string? Issuer, DateOnly IssuedOn);

// A certificate or a course.
public sealed class CandidateCertificate
{
    public Guid Id { get; private set; }
    public string Name { get; private set; } = null!;
    public string Issuer { get; private set; } = null!;

    // Always the first day of a month.
    public DateOnly IssuedOn { get; private set; }

    private CandidateCertificate() { }

    internal static CandidateCertificate Create(CertificateDetails details, DateOnly today)
    {
        var certificate = new CandidateCertificate { Id = Guid.NewGuid() };
        certificate.Change(details, today);
        return certificate;
    }

    // Everything is checked before anything is set, so a rejected change leaves the entry as it was.
    internal void Change(CertificateDetails details, DateOnly today)
    {
        var name = ResumeEntryRules.Text(details.Name, ResumeEntryRules.MaxTextLength, "Name");
        var issuer = ResumeEntryRules.Text(details.Issuer, ResumeEntryRules.MaxTextLength, "Issuer");
        var issuedOn = ResumeEntryRules.Month(details.IssuedOn, today, "Date");

        Name = name;
        Issuer = issuer;
        IssuedOn = issuedOn;
    }
}
