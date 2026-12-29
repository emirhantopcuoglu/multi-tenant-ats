namespace Ats.Shared.Kernel;

// Constants so a typo is a build error. EmailTextResourceTests checks both languages define all
// of them. Each body is a whole HTML fragment so it translates as one unit.
public static class EmailTextKeys
{
    // Around every email.
    public static class Layout
    {
        public const string Footer = "layout.footer";
        public const string PlainLink = "layout.plainLink";
    }

    public static class Candidate
    {
        public const string VerifyEmailSubject = "candidate.verifyEmail.subject";

        // {0} first name.
        public const string VerifyEmailBody = "candidate.verifyEmail.body";
        public const string VerifyEmailButton = "candidate.verifyEmail.button";

        // {0} hours the link stays valid.
        public const string VerifyEmailNote = "candidate.verifyEmail.note";

        public const string ResetPasswordSubject = "candidate.resetPassword.subject";

        public const string ResetPasswordBody = "candidate.resetPassword.body";
        public const string ResetPasswordButton = "candidate.resetPassword.button";
        public const string ResetPasswordNote = "candidate.resetPassword.note";

        public const string PasswordResetSubject = "candidate.passwordReset.subject";
        public const string PasswordResetBody = "candidate.passwordReset.body";

        public const string PasswordChangedSubject = "candidate.passwordChanged.subject";
        public const string PasswordChangedBody = "candidate.passwordChanged.body";

        public const string EmailChangeConfirmSubject = "candidate.emailChangeConfirm.subject";

        public const string EmailChangeConfirmBody = "candidate.emailChangeConfirm.body";
        public const string EmailChangeConfirmButton = "candidate.emailChangeConfirm.button";
        public const string EmailChangeConfirmNote = "candidate.emailChangeConfirm.note";

        public const string EmailChangedSubject = "candidate.emailChanged.subject";
        public const string EmailChangedBody = "candidate.emailChanged.body";

        public const string DeletionRequestedSubject = "candidate.deletionRequested.subject";

        // {0} first name, {1} date after which the account is erased.
        public const string DeletionRequestedBody = "candidate.deletionRequested.body";
    }

    public static class Company
    {
        public const string ConfirmEmailSubject = "company.confirmEmail.subject";

        // {0} first name.
        public const string ConfirmEmailBody = "company.confirmEmail.body";
        public const string ConfirmEmailButton = "company.confirmEmail.button";

        // {0} hours the link stays valid.
        public const string ConfirmEmailNote = "company.confirmEmail.note";

        public const string AlreadyRegisteredSubject = "company.alreadyRegistered.subject";

        // {0} first name.
        public const string AlreadyRegisteredBody = "company.alreadyRegistered.body";

        public const string ResetPasswordSubject = "company.resetPassword.subject";

        public const string ResetPasswordBody = "company.resetPassword.body";
        public const string ResetPasswordButton = "company.resetPassword.button";

        // {0} minutes the link stays valid.
        public const string ResetPasswordNote = "company.resetPassword.note";

        public const string PasswordResetSubject = "company.passwordReset.subject";
        public const string PasswordResetBody = "company.passwordReset.body";

        public const string InvitationSubject = "company.invitation.subject";

        // {0} company name, {1} role name.
        public const string InvitationBody = "company.invitation.body";
        public const string InvitationButton = "company.invitation.button";

        // {0} days the invitation stays valid.
        public const string InvitationNote = "company.invitation.note";

        // Followed by a role name, e.g. "company.role.Admin".
        public const string RolePrefix = "company.role.";

        // Listed here because the kernel can't reference a module's roles.
        public static readonly IReadOnlyList<string> Roles = ["Admin", "Recruiter", "HiringManager", "ReadOnly"];
    }

    // In every body, {0} is the first name and company names are plain text.
    public static class Application
    {
        // The button to the application.
        public const string Button = "application.button";

        public const string SubmittedSubject = "application.submitted.subject";

        // {1} job title, {2} company.
        public const string SubmittedBody = "application.submitted.body";

        public const string RejectedSubject = "application.rejected.subject";

        // {1} role phrase, {2} company.
        public const string RejectedBody = "application.rejected.body";

        // The button to the open jobs, under a rejection.
        public const string JobsButton = "application.jobsButton";

        public const string HiredSubject = "application.hired.subject";

        // {1} role phrase, {2} company.
        public const string HiredBody = "application.hired.body";

        public const string StageChangedSubject = "application.stageChanged.subject";

        // {1} job title, {2} new stage, {3} company.
        public const string StageChangedBody = "application.stageChanged.body";

        // The role phrase: {0} job title, or the fallback when the title is missing.
        public const string Role = "application.role";
        public const string FallbackRole = "application.fallbackRole";

        // Followed by the name of a default stage, e.g. "application.stage.Applied".
        public const string StagePrefix = "application.stage.";

        // Listed here because the kernel can't reference a module's domain.
        public static readonly IReadOnlyList<string> Stages =
            ["Applied", "Screening", "Interview", "Offer", "Hired", "Rejected"];
    }

    // In every body: {0} first name, {1} job title, {2} company, {3} interview type, {4} when.
    // Except for a cancellation, also {5} details and {6} how to join.
    public static class Interview
    {
        // The button to My interviews.
        public const string Button = "interview.button";

        public const string ScheduledSubject = "interview.scheduled.subject";
        public const string ScheduledBody = "interview.scheduled.body";

        public const string RescheduledSubject = "interview.rescheduled.subject";

        // Also {7} previous time.
        public const string RescheduledBody = "interview.rescheduled.body";

        public const string CancelledSubject = "interview.cancelled.subject";

        // {5} what happens next, by reason.
        public const string CancelledBody = "interview.cancelled.body";

        public const string ReminderDayBeforeSubject = "interview.reminder.dayBefore.subject";
        public const string ReminderDayBeforeBody = "interview.reminder.dayBefore.body";

        public const string ReminderStartingSoonSubject = "interview.reminder.startingSoon.subject";
        public const string ReminderStartingSoonBody = "interview.reminder.startingSoon.body";

        // A .NET date pattern; field order and the clock format are language choices.
        public const string DateFormat = "interview.dateFormat";

        // {0} minutes.
        public const string VideoDetails = "interview.details.video";
        public const string PhoneDetails = "interview.details.phone";

        public const string JoinLine = "interview.joinLine";

        // Sent when the room opens, so it says "join now".
        public const string JoinLineNow = "interview.joinLineNow";

        public const string PhoneLine = "interview.phoneLine";
        public const string PhoneLineStartingSoon = "interview.phoneLineStartingSoon";

        // Followed by an InterviewType name, e.g. "interview.type.PhoneScreen".
        public const string TypePrefix = "interview.type.";

        // Followed by an InterviewCancellationReason name. UnknownCancelReason covers unrecognized values.
        public const string CancelReasonPrefix = "interview.cancelReason.";
        public const string UnknownCancelReason = "interview.cancelReason.unknown";

        // Listed here because the kernel can't reference a module's enums.
        public static readonly IReadOnlyList<string> Types =
            ["PhoneScreen", "Technical", "Cultural", "Final"];

        public static readonly IReadOnlyList<string> CancelReasons =
            ["Rescheduling", "CandidateRequested", "CandidateWithdrew", "PositionClosed", "ApplicationRejected"];
    }
}
