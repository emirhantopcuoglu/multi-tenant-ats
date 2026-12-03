using Ats.Modules.CandidateAccounts.Domain;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.CandidateAccounts.Infrastructure;

internal static class CandidateAccountQueries
{
    // Split, so the three lists don't multiply each other in one joined result.
    public static IQueryable<CandidateAccount> IncludeResume(this IQueryable<CandidateAccount> accounts) =>
        accounts
            .Include(a => a.Educations)
            .Include(a => a.Experiences)
            .Include(a => a.Certificates)
            .AsSplitQuery();
}
