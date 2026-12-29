using System.Net;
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
    private readonly CandidateEmailContextReader _emailContext;
    private readonly IIdempotencyGuard _idempotencyGuard;
    private readonly CandidateEmailOptions _emailOptions;
    private readonly ILogger<InterviewRescheduledEmailConsumer> _logger;

    public InterviewRescheduledEmailConsumer(
        IEmailSender emailSender,
        IEmailTextProvider emailText,
        CandidateEmailContextReader emailContext,
        IIdempotencyGuard idempotencyGuard,
        IOptions<CandidateEmailOptions> emailOptions,
        ILogger<InterviewRescheduledEmailConsumer> logger)
    {
        _emailSender = emailSender;
        _emailText = emailText;
        _emailContext = emailContext;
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
        var (language, company) = await _emailContext.GetAsync(message.CandidateEmail, message.TenantId, ct);
        var hasRoom = message.RoomToken is not null;

        // Names and titles are typed by people and go into HTML.
        var body = _emailText.Get(
            EmailTextKeys.Interview.RescheduledBody,
            language,
            WebUtility.HtmlEncode(message.CandidateFirstName),
            WebUtility.HtmlEncode(message.JobTitle),
            company,
            InterviewEmailFormatting.TypeName(message.InterviewType, _emailText, language),
            InterviewEmailFormatting.FormatUtc(message.ScheduledAtUtc, _emailText, language),
            InterviewEmailFormatting.Details(message.DurationMinutes, hasRoom, _emailText, language),
            _emailText.Get(
                hasRoom ? EmailTextKeys.Interview.JoinLine : EmailTextKeys.Interview.PhoneLine, language),
            InterviewEmailFormatting.FormatUtc(message.PreviousScheduledAtUtc, _emailText, language));

        await _emailSender.SendAsync(
            message.CandidateEmail,
            new EmailMessage(_emailText.Get(EmailTextKeys.Interview.RescheduledSubject, language), body, language)
            {
                Button = InterviewEmailFormatting.InterviewsButton(_emailOptions, _emailText, language)
            },
            ct);
    }
}
