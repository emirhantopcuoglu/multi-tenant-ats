namespace Ats.Shared.Kernel;

// Named policies for anonymous endpoints, each its own per-IP bucket. Per-tenant and per-user run as the
// global limiter.
public static class RateLimitPolicies
{
    public const string PerIp = "per-ip";

    public const string PublicRead = "public-read";

    public const string PublicAsset = "public-asset";

    public const string SessionRefresh = "session-refresh";

    public const string CallConnection = "call-connection";
}
