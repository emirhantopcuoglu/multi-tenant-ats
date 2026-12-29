using System.Net;
using Ats.Shared.Contracts.Notifications;
using Ats.Shared.Kernel;
using MassTransit;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Notifications.Infrastructure;

// Emails the candidate when their application moves stage. Own queue, separate from the in-app
// consumer. Idempotent on the message id.
public sealed class ApplicationStageChangedEmailConsumer
    : IConsumer<ApplicationStageChangedIntegrationEvent>
{
    private readonly IEmailSender _emailSender;
    private readonly IEmailTextProvider _emailText;
    private readonly CandidateEmailContextReader _emailContext;
    private readonly IIdempotencyGuard _idempotencyGuard;
    private readonly CandidateEmailOptions _emailOptions;
    private readonly ILogger<ApplicationStageChangedEmailConsumer> _logger;

    public ApplicationStageChangedEmailConsumer(
        IEmailSender emailSender,
        IEmailTextProvider emailText,
        CandidateEmailContextReader emailContext,
        IIdempotencyGuard idempotencyGuard,
        IOptions<CandidateEmailOptions> emailOptions,
        ILogger<ApplicationStageChangedEmailConsumer> logger)
    {
        _emailSender = emailSender;
        _emailText = emailText;
        _emailContext = emailContext;
        _idempotencyGuard = idempotencyGuard;
        _emailOptions = emailOptions.Value;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<ApplicationStageChangedIntegrationEvent> context)
    {
        var message = context.Message;

        var key = $"notifications:application-stage-changed-email:{context.MessageId}";
        var sent = await _idempotencyGuard.ProcessOnceAsync(
            key, () => SendAsync(message, context.CancellationToken));

        if (!sent)
        {
            _logger.LogInformation(
                "Skipped duplicate stage-changed email for application {ApplicationId}",
                message.ApplicationId);
            return;
        }

        _logger.LogInformation(
            "Sent stage-changed email for application {ApplicationId}",
            message.ApplicationId);
    }

    private async Task SendAsync(ApplicationStageChangedIntegrationEvent message, CancellationToken ct)
    {
        var (language, company) = await _emailContext.GetAsync(message.CandidateEmail, message.TenantId, ct);

        // Names and titles are typed by people and go into HTML.
        var body = _emailText.Get(
            EmailTextKeys.Application.StageChangedBody,
            language,
            WebUtility.HtmlEncode(message.CandidateFirstName),
            WebUtility.HtmlEncode(message.JobTitle),
            ApplicationEmailFormatting.StageName(message.ToStageName, _emailText, language),
            company);

        await _emailSender.SendAsync(
            message.CandidateEmail,
            new EmailMessage(_emailText.Get(EmailTextKeys.Application.StageChangedSubject, language), body, language)
            {
                Button = ApplicationEmailFormatting.ApplicationButton(
                    _emailOptions, message.ApplicationId, _emailText, language)
            },
            ct);
    }
}
