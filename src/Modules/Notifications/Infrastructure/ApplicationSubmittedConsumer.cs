using System.Net;
using Ats.Shared.Contracts.Notifications;
using Ats.Shared.Infrastructure;
using Ats.Shared.Kernel;
using MassTransit;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Notifications.Infrastructure;

// Emails the candidate a confirmation after they apply. Idempotent on the message id.
// The language comes from the candidate's account, looked up inside the guard.
public sealed class ApplicationSubmittedConsumer : IConsumer<ApplicationSubmittedIntegrationEvent>
{
    private readonly IEmailSender _emailSender;
    private readonly IEmailTextProvider _emailText;
    private readonly CandidateEmailContextReader _emailContext;
    private readonly IIdempotencyGuard _idempotencyGuard;
    private readonly CandidateEmailOptions _emailOptions;
    private readonly ILogger<ApplicationSubmittedConsumer> _logger;

    public ApplicationSubmittedConsumer(
        IEmailSender emailSender,
        IEmailTextProvider emailText,
        CandidateEmailContextReader emailContext,
        IIdempotencyGuard idempotencyGuard,
        IOptions<CandidateEmailOptions> emailOptions,
        ILogger<ApplicationSubmittedConsumer> logger)
    {
        _emailSender = emailSender;
        _emailText = emailText;
        _emailContext = emailContext;
        _idempotencyGuard = idempotencyGuard;
        _emailOptions = emailOptions.Value;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<ApplicationSubmittedIntegrationEvent> context)
    {
        var message = context.Message;

        var key = $"notifications:application-submitted:{context.MessageId}";
        var sent = await _idempotencyGuard.ProcessOnceAsync(key, () => SendAsync(message, context.CancellationToken));

        if (!sent)
        {
            _logger.LogInformation(
                "Skipped duplicate application-received email for application {ApplicationId}",
                message.ApplicationId);
            return;
        }

        AppMetrics.ApplicationsSubmittedTotal.Inc();
        _logger.LogInformation(
            "Sent application-received email for application {ApplicationId}",
            message.ApplicationId);
    }

    private async Task SendAsync(ApplicationSubmittedIntegrationEvent message, CancellationToken ct)
    {
        var (language, company) = await _emailContext.GetAsync(message.CandidateEmail, message.TenantId, ct);

        // Names and titles are typed by people and go into HTML.
        var body = _emailText.Get(
            EmailTextKeys.Application.SubmittedBody,
            language,
            WebUtility.HtmlEncode(message.CandidateFirstName),
            WebUtility.HtmlEncode(message.JobTitle),
            company);

        await _emailSender.SendAsync(
            message.CandidateEmail,
            new EmailMessage(_emailText.Get(EmailTextKeys.Application.SubmittedSubject, language), body, language)
            {
                Button = ApplicationEmailFormatting.ApplicationButton(
                    _emailOptions, message.ApplicationId, _emailText, language)
            },
            ct);
    }
}
