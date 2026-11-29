using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Applications.Infrastructure;

// The candidate has a row in every company they applied to. Runs with no tenant, so the query
// filters are bypassed.
public sealed class ApplicationCandidateEmailUpdater : ICandidateEmailUpdater
{
    private readonly ApplicationsDbContext _db;

    public ApplicationCandidateEmailUpdater(ApplicationsDbContext db) => _db = db;

    public async Task UpdateEmailAsync(
        Guid candidateAccountId, string newEmail, CancellationToken cancellationToken = default)
    {
        var candidates = await _db.Candidates
            .IgnoreQueryFilters()
            .Where(c => c.CandidateAccountId == candidateAccountId)
            .ToListAsync(cancellationToken);

        foreach (var candidate in candidates)
            candidate.ChangeEmail(newEmail);

        await _db.SaveChangesAsync(cancellationToken);
    }
}
