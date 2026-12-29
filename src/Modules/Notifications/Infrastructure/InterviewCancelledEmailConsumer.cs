using System.Net;
using Ats.Shared.Contracts.Notifications;
using Ats.Shared.Kernel;
using MassTransit;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Notifications.Infrastructure;

// Emails the candidate when an interview is cancelled. The reason decides whether the email says
// another invitation is coming. The recruiter's note isn't on the event.
public sealed class InterviewCancelledEmailConsumer
    : IConsumer<InterviewCancelledIntegrationEvent>
{
    private readonly IEmailSender _emailSender;
    private readonly IEmailTextProvider _emailText;
    private readonly CandidateEmailContextReader _emailContext;
    private readonly IIdempotencyGuard _idempotencyGuard;
    private readonly CandidateEmailOptions _emailOptions;
    private readonly ILogger<InterviewCancelledEmailConsumer> _logger;

    public InterviewCancelledEmailConsumer(
        IEmailSender emailSender,
        IEmailTextProvider emailText,
        CandidateEmailContextReader emailContext,
        IIdempotencyGuard idempotencyGuard,
        IOptions<CandidateEmailOptions> emailOptions,
        ILogger<InterviewCancelledEmailConsumer> logger)
    {
        _emailSender = emailSender;
        _emailText = emailText;
        _emailContext = emailContext;
        _idempotencyGuard = idempotencyGuard;
        _emailOptions = emailOptions.Value;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<InterviewCancelledIntegrationEvent> context)
    {
        var message = context.Message;

        var key = $"notifications:interview-cancelled-email:{context.MessageId}";
        var sent = await _idempotencyGuard.ProcessOnceAsync(
            key, () => SendAsync(message, context.CancellationToken));

        if (!sent)
        {
            _logger.LogInformation(
                "Skipped duplicate interview-cancelled email for interview {InterviewId}",
                message.InterviewId);
            return;
        }

        _logger.LogInformation(
            "Sent interview-cancelled email for interview {InterviewId}",
            message.InterviewId);
    }

    private async Task SendAsync(InterviewCancelledIntegrationEvent message, CancellationToken ct)
    {
        var (language, company) = await _emailContext.GetAsync(message.CandidateEmail, message.TenantId, ct);

        // Names and titles are typed by people and go into HTML.
        var body = _emailText.Get(
            EmailTextKeys.Interview.CancelledBody,
            language,
            WebUtility.HtmlEncode(message.CandidateFirstName),
            WebUtility.HtmlEncode(message.JobTitle),
            company,
            InterviewEmailFormatting.TypeName(message.InterviewType, _emailText, language),
            InterviewEmailFormatting.FormatUtc(message.ScheduledAtUtc, _emailText, language),
            InterviewEmailFormatting.CancellationClosing(message.Reason, _emailText, language));

        await _emailSender.SendAsync(
            message.CandidateEmail,
            new EmailMessage(_emailText.Get(EmailTextKeys.Interview.CancelledSubject, language), body, language)
            {
                Button = ApplicationEmailFormatting.ApplicationButton(
                    _emailOptions, message.ApplicationId, _emailText, language)
            },
            ct);
    }
}
