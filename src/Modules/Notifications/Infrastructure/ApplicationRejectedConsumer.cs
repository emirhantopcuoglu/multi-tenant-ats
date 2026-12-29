using System.Net;
using Ats.Shared.Contracts.Notifications;
using Ats.Shared.Kernel;
using MassTransit;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Notifications.Infrastructure;

// Emails the candidate a generic rejection; the recruiter's reason is never included.
// Idempotent on the message id. The language comes from the candidate's account, so it is looked
// up here inside the guard.
public sealed class ApplicationRejectedConsumer : IConsumer<ApplicationRejectedIntegrationEvent>
{
    private readonly IEmailSender _emailSender;
    private readonly IEmailTextProvider _emailText;
    private readonly CandidateEmailContextReader _emailContext;
    private readonly IIdempotencyGuard _idempotencyGuard;
    private readonly CandidateEmailOptions _emailOptions;
    private readonly ILogger<ApplicationRejectedConsumer> _logger;

    public ApplicationRejectedConsumer(
        IEmailSender emailSender,
        IEmailTextProvider emailText,
        CandidateEmailContextReader emailContext,
        IIdempotencyGuard idempotencyGuard,
        IOptions<CandidateEmailOptions> emailOptions,
        ILogger<ApplicationRejectedConsumer> logger)
    {
        _emailSender = emailSender;
        _emailText = emailText;
        _emailContext = emailContext;
        _idempotencyGuard = idempotencyGuard;
        _emailOptions = emailOptions.Value;
        _logger = logger;
    }

    public async Task Consume(ConsumeContext<ApplicationRejectedIntegrationEvent> context)
    {
        var message = context.Message;

        var key = $"notifications:application-rejected:{context.MessageId}";
        var sent = await _idempotencyGuard.ProcessOnceAsync(
            key, () => SendAsync(message, context.CancellationToken));

        if (!sent)
        {
            _logger.LogInformation(
                "Skipped duplicate application-rejected email for application {ApplicationId}",
                message.ApplicationId);
            return;
        }

        _logger.LogInformation(
            "Sent application-rejected email for application {ApplicationId}",
            message.ApplicationId);
    }

    private async Task SendAsync(ApplicationRejectedIntegrationEvent message, CancellationToken ct)
    {
        var (language, company) = await _emailContext.GetAsync(message.CandidateEmail, message.TenantId, ct);

        // Names and titles are typed by people and go into HTML.
        var body = _emailText.Get(
            EmailTextKeys.Application.RejectedBody,
            language,
            WebUtility.HtmlEncode(message.CandidateFirstName),
            ApplicationEmailFormatting.RolePhrase(message.JobTitle, _emailText, language),
            company);

        await _emailSender.SendAsync(
            message.CandidateEmail,
            new EmailMessage(_emailText.Get(EmailTextKeys.Application.RejectedSubject, language), body, language)
            {
                Button = new EmailButton(
                    _emailText.Get(EmailTextKeys.Application.JobsButton, language), _emailOptions.JobsUrl)
            },
            ct);
    }
}
