using Ats.Modules.Tenants.Application;
using Ats.Modules.Tenants.Domain;

namespace Ats.Modules.Tenants.Infrastructure;

// Both the profile and the logo service answer with the whole profile.
internal static class TenantProfileMapping
{
    public static TenantProfileDto ToProfileDto(this Tenant tenant) => new(
        tenant.Name,
        tenant.Slug,
        tenant.Description,
        tenant.Website,
        tenant.Location,
        tenant.Sector,
        tenant.EmployeeCount,
        tenant.FoundedYear,
        tenant.LinkedInUrl,
        tenant.InstagramUrl,
        tenant.XUrl,
        tenant.GitHubUrl,
        tenant.Benefits,
        tenant.LogoId,
        tenant.Version);
}
