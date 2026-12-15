using MediatR;

namespace Ats.Modules.Applications.Application.Events;

// Raised on the first profile view only.
public sealed record ApplicationProfileViewedEvent(
    Guid ApplicationId,
    Guid JobId,
    string JobTitle,
    Guid CandidateId,
    Guid? CandidateAccountId,
    Guid TenantId) : INotification;
