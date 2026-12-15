namespace Ats.Modules.Applications.Domain;

// Active is the only non-terminal state. Expired means the company never decided and the job has been
// closed for the whole retention period.
public enum ApplicationStatus { Active, Withdrawn, Rejected, Hired, Expired }

// Lets code reason about stages without matching on their names.
//   Interview - where an application goes when an interview is scheduled
public enum PipelineStageType { Initial, Active, Interview, FinalHired, FinalRejected }

// Each value has a payload shape from the matching ApplicationActivity factory.
//   StageCorrected - a fix for a wrong move, in any direction, always with a reason
//   Withdrawn      - closed by the candidate; ActorUserId is null
//   ProfileViewed  - the first time someone at the company opened the candidate's profile
public enum ApplicationActivityType
{
    Submitted, StageChanged, Rejected, Viewed, Hired, StageCorrected, Withdrawn, ProfileViewed
}
