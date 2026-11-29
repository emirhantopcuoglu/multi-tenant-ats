using Ats.Modules.Jobs.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Ats.Modules.Jobs.Infrastructure;

// Closes published jobs whose publication period has run out. Scheduled by Hangfire, with no tenant, so
// the query filters are bypassed.
public sealed class JobExpiryJob
{
    private readonly JobsDbContext _db;
    private readonly ILogger<JobExpiryJob> _logger;

    public JobExpiryJob(JobsDbContext db, ILogger<JobExpiryJob> logger)
    {
        _db = db;
        _logger = logger;
    }

    // One job failing (e.g. a recruiter saving it at the same moment) doesn't stop the others; the next
    // run tries it again.
    public async Task ExpireDueJobsAsync(CancellationToken ct = default)
    {
        var nowUtc = DateTime.UtcNow;
        var dueIds = await _db.Jobs
            .IgnoreQueryFilters()
            .Where(j => j.Status == JobStatus.Published && j.ExpiresAtUtc <= nowUtc)
            .Select(j => j.Id)
            .ToListAsync(ct);

        var failedCount = 0;
        foreach (var jobId in dueIds)
        {
            try
            {
                var job = await _db.Jobs.IgnoreQueryFilters().SingleAsync(j => j.Id == jobId, ct);
                job.Expire(nowUtc);
                await _db.SaveChangesAsync(ct);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                failedCount++;
                _logger.LogError(exception, "Failed to expire job {JobId}", jobId);
            }
            finally
            {
                // A failed save leaves its changes tracked, and the next job's save would retry them.
                _db.ChangeTracker.Clear();
            }
        }

        _logger.LogInformation("Job expiry closed {ExpiredCount} of {DueCount} job(s)", dueIds.Count - failedCount, dueIds.Count);

        // Fails the run so it shows on the dashboard.
        if (failedCount > 0)
            throw new InvalidOperationException($"{failedCount} job(s) could not be expired.");
    }
}
