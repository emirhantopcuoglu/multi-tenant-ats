namespace Ats.Shared.Kernel;

// For what it takes to get into a call: colleagues browsing at the same time must not keep an interviewer out.
// The per-user limit still counts.
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class ExemptFromTenantRateLimitAttribute : Attribute;
