using System.Text.Encodings.Web;
using Ats.Modules.Interviews.Application.Interviews;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Interviews.Api.Authorization;

public sealed class InterviewRoomTicketAuthenticationOptions : AuthenticationSchemeOptions
{
    // The web app's own origins. A browser sends its page's origin on every WebSocket handshake.
    public IReadOnlyCollection<string> AllowedOrigins { get; set; } = [];
}

// Signs in a call connection with a ticket from POST interview-room/{roomToken}/ticket. The other checks
// come first, so a request refused for another reason doesn't use the ticket up.
public sealed class InterviewRoomTicketAuthenticationHandler
    : AuthenticationHandler<InterviewRoomTicketAuthenticationOptions>
{
    public const string SchemeName = "InterviewRoomTicket";

    // A browser can't set headers on a WebSocket, so the ticket comes in the query string.
    public const string TicketQueryKey = "ticket";

    // Browsers treat it as secure too, so the app still runs over plain HTTP on a developer's machine.
    private const string LocalHost = "localhost";

    private readonly IInterviewRoomTicketStore _tickets;

    public InterviewRoomTicketAuthenticationHandler(
        IOptionsMonitor<InterviewRoomTicketAuthenticationOptions> options,
        ILoggerFactory logger,
        UrlEncoder encoder,
        IInterviewRoomTicketStore tickets)
        : base(options, logger, encoder)
    {
        _tickets = tickets;
    }

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (!Request.IsHttps && !string.Equals(Request.Host.Host, LocalHost, StringComparison.OrdinalIgnoreCase))
            return AuthenticateResult.Fail("Not over HTTPS.");
        if (!Options.AllowedOrigins.Contains(Request.Headers.Origin.ToString(), StringComparer.OrdinalIgnoreCase))
            return AuthenticateResult.Fail("Origin not allowed.");

        var ticket = Request.Query[TicketQueryKey].ToString();
        var claims = ticket.Length == 0 ? null : await _tickets.ConsumeAsync(ticket);
        return claims is null
            ? AuthenticateResult.Fail("Unknown, expired or used ticket.")
            : AuthenticateResult.Success(
                new AuthenticationTicket(InterviewRoomPrincipal.Create(claims, Scheme.Name), Scheme.Name));
    }
}
