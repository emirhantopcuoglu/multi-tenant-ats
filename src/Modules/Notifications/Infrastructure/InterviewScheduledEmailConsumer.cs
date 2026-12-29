using System.Net;
using Ats.Shared.Contracts.Notifications;
using Ats.Shared.Kernel;
using MassTransit;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Notifications.Infrastructure;

// Emails the candidate the interview details. Idempotent on the message id.
public sealed class InterviewScheduledEmailConsumer
    : IConsumer<InterviewScheduledIntegrationEvent>
{
    private readonly IEmailSender _emailSender;
    private readonly IEmailTextProvider _emailText;
    private readonly CandidateEmailContextReader _emailContext;
    private readonly IIdempotencyGuard _idempotencyGuard;
    private readonly CandidateEmailOptions _emailOptions;
    private readonly ILogger<InterviewScheduledEmailConsumer> _logger;

    public InterviewScheduledEmailConsumer(
        IEmailSender emailSender,
        IEmailTextProvider emailText,
        CandidateEmailContextReader emailContext,
        IIdempotencyGuard idempotencyGuard,
        IOptions<CandidateEmailOptions> emailOptions,
        ILogger<InterviewScheduledEmailConsumer> logger)
    {
        _emailSender = emailSender;
        _emailText = emailText;
        _emailContext = emailContext;
        _idempotencyGuard = idempotencyGuard;
        _emailOptions = emailOptions.Value;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<InterviewScheduledIntegrationEvent> context)
    {
        var message = context.Message;

        var key = $"notifications:interview-scheduled-email:{context.MessageId}";
        var sent = await _idempotencyGuard.ProcessOnceAsync(
            key, () => SendAsync(message, context.CancellationToken));

        if (!sent)
        {
            _logger.LogInformation(
                "Skipped duplicate interview-scheduled email for interview {InterviewId}",
                message.InterviewId);
            return;
        }

        _logger.LogInformation(
            "Sent interview-scheduled email for interview {InterviewId}",
            message.InterviewId);
    }

    private async Task SendAsync(InterviewScheduledIntegrationEvent message, CancellationToken ct)
    {
        var (language, company) = await _emailContext.GetAsync(message.CandidateEmail, message.TenantId, ct);
        var hasRoom = message.RoomToken is not null;

        // Names and titles are typed by people and go into HTML.
        var body = _emailText.Get(
            EmailTextKeys.Interview.ScheduledBody,
            language,
            WebUtility.HtmlEncode(message.CandidateFirstName),
            WebUtility.HtmlEncode(message.JobTitle),
            company,
            InterviewEmailFormatting.TypeName(message.InterviewType, _emailText, language),
            InterviewEmailFormatting.FormatUtc(message.ScheduledAtUtc, _emailText, language),
            InterviewEmailFormatting.Details(message.DurationMinutes, hasRoom, _emailText, language),
            _emailText.Get(
                hasRoom ? EmailTextKeys.Interview.JoinLine : EmailTextKeys.Interview.PhoneLine, language));

        await _emailSender.SendAsync(
            message.CandidateEmail,
            new EmailMessage(_emailText.Get(EmailTextKeys.Interview.ScheduledSubject, language), body, language)
            {
                Button = InterviewEmailFormatting.InterviewsButton(_emailOptions, _emailText, language)
            },
            ct);
    }
}
