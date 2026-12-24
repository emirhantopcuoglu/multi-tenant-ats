using System.Text;
using System.Text.Json.Serialization;
using Ats.Modules.Interviews.Api;
using Ats.Modules.Interviews.Api.Authorization;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Infrastructure;
using Ats.Shared.Infrastructure;
using Ats.Shared.Kernel;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR;

namespace Ats.Api.Extensions;

public static class InterviewRoomCallExtensions
{
    public const string HubPath = "/hubs/interview-room";

    private const int MinTurnSecretBytes = 32;
    private static readonly string[] TurnUrlSchemes = ["turn:", "turns:"];

    // The call connection, the ticket sign-in it uses, the relay credentials, the sweep that closes
    // expired connections and the recheck that sends people out when their interview changes.
    public static IHostApplicationBuilder AddInterviewRoomCalls(this IHostApplicationBuilder builder)
    {
        // Browsers don't apply CORS to WebSockets, so the ticket handler checks the same origins itself.
        var corsOptions = builder.Configuration
            .GetSection(CorsOptions.SectionName).Get<CorsOptions>() ?? new CorsOptions();

        builder.Services.AddSingleton<InterviewRoomMessageLimit>();
        builder.Services.AddSignalR()
            .AddHubOptions<InterviewRoomHub>(options => options.AddFilter<InterviewRoomMessageLimit>())
            // Enums as names, like the REST API.
            .AddJsonProtocol(options =>
                options.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

        builder.Services.AddAuthentication()
            .AddScheme<InterviewRoomTicketAuthenticationOptions, InterviewRoomTicketAuthenticationHandler>(
                InterviewRoomTicketAuthenticationHandler.SchemeName,
                options => options.AllowedOrigins = corsOptions.AllowedOrigins);

        builder.Services.AddHostedService<InterviewRoomAccessSweeper>();
        builder.Services.AddScoped<IInterviewRoomAccessRecheck, InterviewRoomAccessRecheck>();
        AddRelayCredentials(builder);

        return builder;
    }

    // Every participant sees a username and its HMAC, so a short secret could be guessed offline.
    private static void AddRelayCredentials(IHostApplicationBuilder builder)
    {
        builder.Services.AddOptions<TurnOptions>()
            .Bind(builder.Configuration.GetSection(TurnOptions.SectionName))
            .Validate(
                options => Encoding.UTF8.GetByteCount(options.Secret) >= MinTurnSecretBytes,
                $"Turn:Secret must be at least {MinTurnSecretBytes} bytes.")
            .Validate(
                options => options.Urls.Length > 0 && options.Urls.All(IsTurnUrl),
                "Turn:Urls must be turn: or turns: URLs.")
            .ValidateOnStart();
        builder.Services.AddSingleton<IInterviewRoomRelayCredentials, CoturnRelayCredentials>();
    }

    private static bool IsTurnUrl(string url) =>
        TurnUrlSchemes.Any(scheme => url.StartsWith(scheme, StringComparison.OrdinalIgnoreCase));

    // WebSockets only: the ticket is spent on a single handshake, and every browser that can make the call
    // has them.
    public static IEndpointRouteBuilder MapInterviewRoomHub(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapHub<InterviewRoomHub>(HubPath, options => options.Transports = HttpTransportType.WebSockets)
            .RequireRateLimiting(RateLimitPolicies.CallConnection);
        return endpoints;
    }
}
