namespace Ats.Shared.Kernel;

// In the Kernel because several modules send email.
public interface IEmailSender
{
    Task SendAsync(string toEmail, EmailMessage message, CancellationToken cancellationToken = default);
}
