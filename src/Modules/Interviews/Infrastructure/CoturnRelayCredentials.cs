using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Ats.Modules.Interviews.Application.Interviews;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Interviews.Infrastructure;

public sealed class TurnOptions
{
    public const string SectionName = "Turn";

    // coturn has the same one as its static-auth-secret.
    public string Secret { get; init; } = string.Empty;

    public string[] Urls { get; init; } = [];
}

// coturn's time-limited credentials: the username carries the expiry and the password is its HMAC under
// the shared secret, so the relay refuses it once that time has passed.
public sealed class CoturnRelayCredentials : IInterviewRoomRelayCredentials
{
    private readonly TurnOptions _options;

    public CoturnRelayCredentials(IOptions<TurnOptions> options) => _options = options.Value;

    public InterviewRoomRelayCredential Issue(Guid sessionId, DateTime expiresAtUtc)
    {
        var expiresAt = (long)(expiresAtUtc - DateTime.UnixEpoch).TotalSeconds;
        var username = string.Create(CultureInfo.InvariantCulture, $"{expiresAt}:{sessionId:N}");
        // coturn's format fixes SHA-1; HMAC doesn't depend on SHA-1's broken collision resistance.
        var signature = HMACSHA1.HashData(Encoding.UTF8.GetBytes(_options.Secret), Encoding.UTF8.GetBytes(username));
        return new InterviewRoomRelayCredential(_options.Urls, username, Convert.ToBase64String(signature));
    }
}
