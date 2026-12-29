using System.Net;
using Ats.Shared.Contracts.Notifications;
using Ats.Shared.Kernel;
using MassTransit;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Notifications.Infrastructure;

// Emails the candidate when they are hired. Idempotent on the message id.
public sealed class ApplicationHiredConsumer : IConsumer<ApplicationHiredIntegrationEvent>
{
    private readonly IEmailSender _emailSender;
    private readonly IEmailTextProvider _emailText;
    private readonly CandidateEmailContextReader _emailContext;
    private readonly IIdempotencyGuard _idempotencyGuard;
    private readonly CandidateEmailOptions _emailOptions;
    private readonly ILogger<ApplicationHiredConsumer> _logger;

    public ApplicationHiredConsumer(
        IEmailSender emailSender,
        IEmailTextProvider emailText,
        CandidateEmailContextReader emailContext,
        IIdempotencyGuard idempotencyGuard,
        IOptions<CandidateEmailOptions> emailOptions,
        ILogger<ApplicationHiredConsumer> logger)
    {
        _emailSender = emailSender;
        _emailText = emailText;
        _emailContext = emailContext;
        _idempotencyGuard = idempotencyGuard;
        _emailOptions = emailOptions.Value;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<ApplicationHiredIntegrationEvent> context)
    {
        var message = context.Message;

        var key = $"notifications:application-hired:{context.MessageId}";
        var sent = await _idempotencyGuard.ProcessOnceAsync(
            key, () => SendAsync(message, context.CancellationToken));

        if (!sent)
        {
            _logger.LogInformation(
                "Skipped duplicate application-hired email for application {ApplicationId}",
                message.ApplicationId);
            return;
        }

        _logger.LogInformation(
            "Sent application-hired email for application {ApplicationId}",
            message.ApplicationId);
    }

    private async Task SendAsync(ApplicationHiredIntegrationEvent message, CancellationToken ct)
    {
        var (language, company) = await _emailContext.GetAsync(message.CandidateEmail, message.TenantId, ct);

        // Names and titles are typed by people and go into HTML.
        var body = _emailText.Get(
            EmailTextKeys.Application.HiredBody,
            language,
            WebUtility.HtmlEncode(message.CandidateFirstName),
            ApplicationEmailFormatting.RolePhrase(message.JobTitle, _emailText, language),
            company);

        await _emailSender.SendAsync(
            message.CandidateEmail,
            new EmailMessage(_emailText.Get(EmailTextKeys.Application.HiredSubject, language), body, language)
            {
                Button = ApplicationEmailFormatting.ApplicationButton(
                    _emailOptions, message.ApplicationId, _emailText, language)
            },
            ct);
    }
}
