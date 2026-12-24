namespace Ats.Shared.Infrastructure;

public sealed class RateLimitingOptions
{
    public const string SectionName = "RateLimiting";

    // Anonymous endpoints like login and register, per client IP.
    public int PerIpPermitLimit { get; init; } = 5;

    // Public job and company pages, per client IP.
    public int PublicReadPermitLimit { get; init; } = 60;

    // Company logos, per client IP. One job list shows up to 20; a browser caches each for good.
    public int PublicAssetPermitLimit { get; init; } = 300;

    // Session refresh, per client IP. Every page load refreshes, and there is no password to guess.
    public int SessionRefreshPermitLimit { get; init; } = 60;

    // New call connections, per client IP. Each looks its ticket up in Redis before anyone is signed in.
    public int CallConnectionPermitLimit { get; init; } = 60;

    public int PerUserPermitLimit { get; init; } = 60;

    public int PerTenantPermitLimit { get; init; } = 100;

    // Shared by all the limits.
    public int WindowSeconds { get; init; } = 60;
}
