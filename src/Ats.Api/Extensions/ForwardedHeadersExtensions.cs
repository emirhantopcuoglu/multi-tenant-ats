using System.Net;
using Microsoft.AspNetCore.HttpOverrides;

namespace Ats.Api.Extensions;

public static class ForwardedHeadersExtensions
{
    public const string KnownProxiesKey = "ForwardedHeaders:KnownProxies";

    // Only these addresses may set X-Forwarded-For, besides loopback. Behind a reverse proxy every
    // request comes from the proxy's address, so without it the rate limiter would put all visitors in
    // one bucket; trusting anyone else would let a client pick its own IP.
    public static IHostApplicationBuilder AddForwardedHeaders(this IHostApplicationBuilder builder)
    {
        var knownProxies = (builder.Configuration.GetSection(KnownProxiesKey).Get<string[]>() ?? [])
            .Select(ParseProxyAddress)
            .ToList();

        builder.Services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            foreach (var proxy in knownProxies)
                options.KnownProxies.Add(proxy);
        });

        return builder;
    }

    // Parsed at startup, so a typo stops the API instead of silently trusting no one.
    private static IPAddress ParseProxyAddress(string value) =>
        IPAddress.TryParse(value, out var address)
            ? address
            : throw new InvalidOperationException($"{KnownProxiesKey} has \"{value}\", which is not an IP address.");
}
