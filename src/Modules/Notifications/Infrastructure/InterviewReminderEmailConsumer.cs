using System.Net;
using Ats.Shared.Contracts.Notifications;
using Ats.Shared.Kernel;
using MassTransit;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Notifications.Infrastructure;

// Keyed on InterviewReminderIdentity, not the message id: the sweep can republish the same reminder
// under a new message id after a failed save.
public sealed class InterviewReminderEmailConsumer
    : IConsumer<InterviewReminderDueIntegrationEvent>
{
    private readonly IEmailSender _emailSender;
    private readonly IEmailTextProvider _emailText;
    private readonly CandidateEmailContextReader _emailContext;
    private readonly IIdempotencyGuard _idempotencyGuard;
    private readonly CandidateEmailOptions _emailOptions;
    private readonly ILogger<InterviewReminderEmailConsumer> _logger;

    public InterviewReminderEmailConsumer(
        IEmailSender emailSender,
        IEmailTextProvider emailText,
        CandidateEmailContextReader emailContext,
        IIdempotencyGuard idempotencyGuard,
        IOptions<CandidateEmailOptions> emailOptions,
        ILogger<InterviewReminderEmailConsumer> logger)
    {
        _emailSender = emailSender;
        _emailText = emailText;
        _emailContext = emailContext;
        _idempotencyGuard = idempotencyGuard;
        _emailOptions = emailOptions.Value;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<InterviewReminderDueIntegrationEvent> context)
    {
        var message = context.Message;

        var key = $"notifications:interview-reminder-email:{InterviewReminderIdentity.For(message)}";
        var sent = await _idempotencyGuard.ProcessOnceAsync(
            key, () => SendAsync(message, context.CancellationToken));

        if (!sent)
        {
            _logger.LogInformation(
                "Skipped duplicate {ReminderKind} reminder email for interview {InterviewId}",
                message.Kind,
                message.InterviewId);
            return;
        }

        _logger.LogInformation(
            "Sent {ReminderKind} reminder email for interview {InterviewId}",
            message.Kind,
            message.InterviewId);
    }

    private async Task SendAsync(InterviewReminderDueIntegrationEvent message, CancellationToken ct)
    {
        var (language, company) = await _emailContext.GetAsync(message.CandidateEmail, message.TenantId, ct);
        var hasRoom = message.RoomToken is not null;
        // Starting-soon goes out when the room opens, so it says "join now".
        var isStartingSoon = message.Kind == InterviewReminderKinds.StartingSoon;
        var (subjectKey, bodyKey) = isStartingSoon
            ? (EmailTextKeys.Interview.ReminderStartingSoonSubject, EmailTextKeys.Interview.ReminderStartingSoonBody)
            : (EmailTextKeys.Interview.ReminderDayBeforeSubject, EmailTextKeys.Interview.ReminderDayBeforeBody);
        var joinLineKey = (hasRoom, isStartingSoon) switch
        {
            (true, true) => EmailTextKeys.Interview.JoinLineNow,
            (true, false) => EmailTextKeys.Interview.JoinLine,
            (false, true) => EmailTextKeys.Interview.PhoneLineStartingSoon,
            (false, false) => EmailTextKeys.Interview.PhoneLine
        };

        // Names and titles are typed by people and go into HTML.
        var body = _emailText.Get(
            bodyKey,
            language,
            WebUtility.HtmlEncode(message.CandidateFirstName),
            WebUtility.HtmlEncode(message.JobTitle),
            company,
            InterviewEmailFormatting.TypeName(message.InterviewType, _emailText, language),
            InterviewEmailFormatting.FormatUtc(message.ScheduledAtUtc, _emailText, language),
            InterviewEmailFormatting.Details(message.DurationMinutes, hasRoom, _emailText, language),
            _emailText.Get(joinLineKey, language));

        await _emailSender.SendAsync(
            message.CandidateEmail,
            new EmailMessage(_emailText.Get(subjectKey, language), body, language)
            {
                Button = InterviewEmailFormatting.InterviewsButton(_emailOptions, _emailText, language)
            },
            ct);
    }
}
