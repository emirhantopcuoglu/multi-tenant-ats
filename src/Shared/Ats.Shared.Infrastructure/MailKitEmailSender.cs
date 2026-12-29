using Ats.Shared.Kernel;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MimeKit;

namespace Ats.Shared.Infrastructure;

public sealed class MailKitEmailSender : IEmailSender
{
    private readonly EmailOptions _options;
    private readonly IEmailTextProvider _emailText;
    private readonly ILogger<MailKitEmailSender> _logger;

    public MailKitEmailSender(
        IOptions<EmailOptions> options, IEmailTextProvider emailText, ILogger<MailKitEmailSender> logger)
    {
        _options = options.Value;
        _emailText = emailText;
        _logger = logger;
    }

    public async Task SendAsync(string toEmail, EmailMessage message, CancellationToken cancellationToken = default)
    {
        // A message queued before the erasure can still arrive after it. The server would reject the
        // address and the message would be retried for nothing.
        if (AnonymizedEmail.IsAnonymized(toEmail))
        {
            _logger.LogInformation("Skipped an email to an erased account");
            return;
        }

        var mail = new MimeMessage();
        mail.From.Add(new MailboxAddress(_options.FromName, _options.FromAddress));
        mail.To.Add(MailboxAddress.Parse(toEmail));
        mail.Subject = message.Subject;
        mail.Body = new BodyBuilder { HtmlBody = EmailTemplate.Render(message, _emailText) }.ToMessageBody();

        using var client = new SmtpClient();

        // Mailpit accepts plaintext; a real SMTP server upgrades with StartTls.
        var socketOptions = _options.UseSsl
            ? SecureSocketOptions.StartTls
            : SecureSocketOptions.None;

        try
        {
            await client.ConnectAsync(_options.Host, _options.Port, socketOptions, cancellationToken);

            if (!string.IsNullOrEmpty(_options.Username))
                await client.AuthenticateAsync(_options.Username, _options.Password ?? string.Empty, cancellationToken);

            await client.SendAsync(new SendRequest(mail), cancellationToken);
            await client.DisconnectAsync(true, cancellationToken);
        }
        catch
        {
            AppMetrics.EmailFailuresTotal.Inc();
            throw;
        }
    }
}
