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
    private readonly byte[] _secret;
    private readonly string[] _urls;

    public CoturnRelayCredentials(IOptions<TurnOptions> options)
    {
        _secret = Encoding.UTF8.GetBytes(options.Value.Secret);
        _urls = options.Value.Urls;
    }

    public InterviewRoomRelayCredential Issue(InterviewRoomCaller caller, Guid interviewId, DateTime expiresAtUtc)
    {
        var expiresAt = (long)(expiresAtUtc - DateTime.UnixEpoch).TotalSeconds;
        var username = string.Create(CultureInfo.InvariantCulture, $"{expiresAt}:{QuotaName(caller, interviewId)}");
        // coturn's format fixes SHA-1; HMAC doesn't depend on SHA-1's broken collision resistance.
        var signature = HMACSHA1.HashData(_secret, Encoding.UTF8.GetBytes(username));
        return new InterviewRoomRelayCredential(_urls, username, Convert.ToBase64String(signature));
    }

    // coturn counts user-quota by what follows the expiry, so asking for more credentials gets nobody more
    // addresses. Hashed, because the username crosses the network in the clear.
    private string QuotaName(InterviewRoomCaller caller, Guid interviewId)
    {
        var person = Encoding.UTF8.GetBytes($"{interviewId:N}:{caller.Role}:{caller.UserId:N}");
        return Convert.ToHexStringLower(HMACSHA256.HashData(_secret, person));
    }
}
