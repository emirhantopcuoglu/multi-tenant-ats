using System.Text.Json.Serialization;
using Ats.Modules.Interviews.Api;
using Ats.Modules.Interviews.Api.Authorization;
using Ats.Shared.Infrastructure;
using Microsoft.AspNetCore.Http.Connections;

namespace Ats.Api.Extensions;

public static class InterviewRoomCallExtensions
{
    public const string HubPath = "/hubs/interview-room";

    // The call connection, the ticket sign-in it uses and the sweep that closes expired connections.
    public static IHostApplicationBuilder AddInterviewRoomCalls(this IHostApplicationBuilder builder)
    {
        // Browsers don't apply CORS to WebSockets, so the ticket handler checks the same origins itself.
        var corsOptions = builder.Configuration
            .GetSection(CorsOptions.SectionName).Get<CorsOptions>() ?? new CorsOptions();

        // Enums as names, like the REST API.
        builder.Services.AddSignalR()
            .AddJsonProtocol(options =>
                options.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

        builder.Services.AddAuthentication()
            .AddScheme<InterviewRoomTicketAuthenticationOptions, InterviewRoomTicketAuthenticationHandler>(
                InterviewRoomTicketAuthenticationHandler.SchemeName,
                options => options.AllowedOrigins = corsOptions.AllowedOrigins);

        builder.Services.AddHostedService<InterviewRoomAccessSweeper>();

        return builder;
    }

    // WebSockets only: the ticket is spent on a single handshake, and every browser that can make the call
    // has them.
    public static IEndpointRouteBuilder MapInterviewRoomHub(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapHub<InterviewRoomHub>(HubPath, options => options.Transports = HttpTransportType.WebSockets);
        return endpoints;
    }
}
