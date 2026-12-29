using System.Net;
using Ats.Shared.Contracts.CandidateAccounts;
using Ats.Shared.Contracts.Tenants;

namespace Ats.Modules.Notifications.Infrastructure;

// CompanyName is HTML-encoded, ready for an email body.
public sealed record CandidateEmailContext(string Language, string CompanyName);

// What every email from a company to a candidate needs besides the event itself.
public sealed class CandidateEmailContextReader
{
    private readonly ICandidateAccountReader _candidateAccounts;
    private readonly ITenantDirectory _tenants;

    public CandidateEmailContextReader(ICandidateAccountReader candidateAccounts, ITenantDirectory tenants)
    {
        _candidateAccounts = candidateAccounts;
        _tenants = tenants;
    }

    public async Task<CandidateEmailContext> GetAsync(string candidateEmail, Guid tenantId, CancellationToken ct)
    {
        var language = await _candidateAccounts.GetPreferredLanguageByEmailAsync(candidateEmail, ct);
        var companies = await _tenants.GetSummariesAsync([tenantId], ct);
        return new CandidateEmailContext(language, WebUtility.HtmlEncode(companies[tenantId].CompanyName));
    }
}
