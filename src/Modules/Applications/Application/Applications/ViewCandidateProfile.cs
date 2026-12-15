using Ats.Modules.Applications.Application.Events;
using Ats.Modules.Applications.Domain;
using Ats.Shared.Contracts.CandidateAccounts;
using Ats.Shared.Contracts.Jobs;
using Ats.Shared.Kernel;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using ApplicationEntity = Ats.Modules.Applications.Domain.Application;

namespace Ats.Modules.Applications.Application.Applications;

// The profile is read live from the account, so the company sees the candidate's current entries.
public sealed record GetApplicationCandidateProfileQuery(Guid ApplicationId) : IQuery<CandidateProfileForCompany>;

public sealed class GetApplicationCandidateProfileHandler
    : IQueryHandler<GetApplicationCandidateProfileQuery, CandidateProfileForCompany>
{
    private readonly IApplicationsDbContext _db;
    private readonly ICandidateProfileReader _profiles;

    public GetApplicationCandidateProfileHandler(IApplicationsDbContext db, ICandidateProfileReader profiles)
    {
        _db = db;
        _profiles = profiles;
    }

    public async Task<Result<CandidateProfileForCompany>> Handle(
        GetApplicationCandidateProfileQuery query, CancellationToken ct)
    {
        var application = await _db.Applications.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == query.ApplicationId, ct);
        if (application is null)
            return Result.Failure<CandidateProfileForCompany>(ApplicationErrors.NotFound);

        // The second check only gives the compiler the id; the first already requires it.
        if (!application.IsCandidateProfileShared || application.CandidateAccountId is not { } candidateAccountId)
            return Result.Failure<CandidateProfileForCompany>(ApplicationErrors.ProfileNotShared);

        var profile = await _profiles.GetForCompanyAsync(candidateAccountId, ct);
        return profile is null
            ? Result.Failure<CandidateProfileForCompany>(ApplicationErrors.ProfileNotShared)
            : Result.Success(profile);
    }
}

// Sent by the API after the profile is returned, like MarkApplicationViewedCommand. Only the first view
// notifies the candidate and goes into the activity log; every view is counted for the tracking page.
public sealed record MarkProfileViewedCommand(Guid ApplicationId) : ICommand<bool>;

public sealed class MarkProfileViewedHandler : ICommandHandler<MarkProfileViewedCommand, bool>
{
    private readonly IApplicationsDbContext _db;
    private readonly IPublisher _publisher;
    private readonly IJobDirectory _jobs;
    private readonly ICurrentUser _currentUser;
    private readonly IActivityLogRepository _activityLog;
    private readonly ILogger<MarkProfileViewedHandler> _logger;

    public MarkProfileViewedHandler(
        IApplicationsDbContext db,
        IPublisher publisher,
        IJobDirectory jobs,
        ICurrentUser currentUser,
        IActivityLogRepository activityLog,
        ILogger<MarkProfileViewedHandler> logger)
    {
        _db = db;
        _publisher = publisher;
        _jobs = jobs;
        _currentUser = currentUser;
        _activityLog = activityLog;
        _logger = logger;
    }

    public async Task<Result<bool>> Handle(MarkProfileViewedCommand command, CancellationToken ct)
    {
        var application = await _db.Applications
            .FirstOrDefaultAsync(a => a.Id == command.ApplicationId, ct);
        if (application is null)
            return Result.Failure<bool>(ApplicationErrors.NotFound);

        var isFirstView = await TryStampFirstViewAsync(application, ct);
        await CompanyInterest.RecordProfileViewAsync(_db, application.Id, ct);
        return Result.Success(isFirstView);
    }

    private async Task<bool> TryStampFirstViewAsync(ApplicationEntity application, CancellationToken ct)
    {
        if (!application.MarkProfileViewed())
            return false;

        // Published before SaveChanges so the outbox message commits with the view stamp.
        var jobTitle = await _jobs.GetJobTitleByIdAsync(application.JobId, ct);
        await _publisher.Publish(
            new ApplicationProfileViewedEvent(
                application.Id, application.JobId, jobTitle ?? string.Empty,
                application.CandidateId, application.CandidateAccountId, application.TenantId),
            ct);

        if (!await FirstStampSave.TrySaveAsync(_db, ct))
            return false;

        await _activityLog.TryAddAsync(
            ApplicationActivity.ProfileViewed(application.Id, _currentUser.UserId), _logger, ct);

        return true;
    }
}
