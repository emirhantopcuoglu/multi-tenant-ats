using System.Net;
using Ats.Shared.Contracts.CandidateAccounts;
using Ats.Shared.Contracts.Notifications;
using Ats.Shared.Kernel;
using MassTransit;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Notifications.Infrastructure;

// Emails the candidate when an interview moves, with both the old and new time.
// Idempotent on the message id.
public sealed class InterviewRescheduledEmailConsumer
    : IConsumer<InterviewRescheduledIntegrationEvent>
{
    private readonly IEmailSender _emailSender;
    private readonly IEmailTextProvider _emailText;
    private readonly ICandidateAccountReader _candidateAccounts;
    private readonly IIdempotencyGuard _idempotencyGuard;
    private readonly InterviewEmailOptions _emailOptions;
    private readonly ILogger<InterviewRescheduledEmailConsumer> _logger;

    public InterviewRescheduledEmailConsumer(
        IEmailSender emailSender,
        IEmailTextProvider emailText,
        ICandidateAccountReader candidateAccounts,
        IIdempotencyGuard idempotencyGuard,
        IOptions<InterviewEmailOptions> emailOptions,
        ILogger<InterviewRescheduledEmailConsumer> logger)
    {
        _emailSender = emailSender;
        _emailText = emailText;
        _candidateAccounts = candidateAccounts;
        _idempotencyGuard = idempotencyGuard;
        _emailOptions = emailOptions.Value;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<InterviewRescheduledIntegrationEvent> context)
    {
        var message = context.Message;

        var key = $"notifications:interview-rescheduled-email:{context.MessageId}";
        var sent = await _idempotencyGuard.ProcessOnceAsync(
            key, () => SendAsync(message, context.CancellationToken));

        if (!sent)
        {
            _logger.LogInformation(
                "Skipped duplicate interview-rescheduled email for interview {InterviewId}",
                message.InterviewId);
            return;
        }

        _logger.LogInformation(
            "Sent interview-rescheduled email for interview {InterviewId}",
            message.InterviewId);
    }

    private async Task SendAsync(InterviewRescheduledIntegrationEvent message, CancellationToken ct)
    {
        var language = await _candidateAccounts.GetPreferredLanguageByEmailAsync(message.CandidateEmail, ct);

        var interviewType = InterviewEmailFormatting.TypeName(message.InterviewType, _emailText, language);
        var previous = InterviewEmailFormatting.FormatUtc(message.PreviousScheduledAtUtc, _emailText, language);
        var updated = InterviewEmailFormatting.FormatUtc(message.ScheduledAtUtc, _emailText, language);

        // Joining still goes through My interviews, and the email says so. Phone screens have no room.
        var hasRoom = message.RoomToken is not null;
        var joinLine = _emailText.Get(
            hasRoom ? EmailTextKeys.Interview.JoinLineUnchanged : EmailTextKeys.Interview.PhoneLineRescheduled, language);

        var body = _emailText.Get(
            EmailTextKeys.Interview.RescheduledBody,
            language,
            WebUtility.HtmlEncode(message.CandidateFirstName),
            interviewType,
            WebUtility.HtmlEncode(message.JobTitle),
            previous,
            updated,
            message.DurationMinutes,
            joinLine);

        await _emailSender.SendAsync(
            message.CandidateEmail,
            new EmailMessage(_emailText.Get(EmailTextKeys.Interview.RescheduledSubject, language), body, language)
            {
                Button = hasRoom
                    ? InterviewEmailFormatting.InterviewsButton(_emailOptions.CandidateInterviewsUrl, _emailText, language)
                    : null
            },
            ct);
    }
}
