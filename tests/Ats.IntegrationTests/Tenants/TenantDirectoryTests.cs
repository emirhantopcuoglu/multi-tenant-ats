using Ats.IntegrationTests.Shared;
using Ats.Modules.Tenants.Domain;
using Ats.Modules.Tenants.Infrastructure;
using Ats.Shared.Contracts.Tenants;
using Ats.Shared.Kernel;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.IntegrationTests.Tenants;

// The user lookups answer for exactly the given tenant, without ICurrentTenant.
[Collection("Integration")]
public sealed class TenantDirectoryTests : IAsyncLifetime
{
    private static readonly string TestPassword = $"Aa1!{Guid.NewGuid():N}";

    private readonly PostgresContainerFixture _fixture;

    public TenantDirectoryTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    public async Task InitializeAsync()
    {
        // Start from an empty users/tenants state so one test never sees another's rows.
        await using var provider = BuildProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<TenantsDbContext>();
        await db.Database.ExecuteSqlRawAsync("DELETE FROM tenants.\"AspNetUserRoles\"");
        await db.Database.ExecuteSqlRawAsync("DELETE FROM tenants.\"AspNetUsers\"");
        await db.Database.ExecuteSqlRawAsync("DELETE FROM tenants.\"Tenants\"");
    }

    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task should_return_only_the_given_tenants_user_ids()
    {
        // Arrange: two members of the target tenant, one member of another tenant
        var tenantId = await SeedTenantAsync("Acme Inc", "acme-directory");
        var ownerId = await SeedUserAsync(tenantId, "owner@acme.test", "Owner", "One");
        var recruiterId = await SeedUserAsync(tenantId, "recruiter@acme.test", "Rec", "Ruiter");

        var otherTenantId = await SeedTenantAsync("Globex", "globex-directory");
        await SeedUserAsync(otherTenantId, "eve@globex.test", "Eve", "External");

        // Act
        await using var provider = BuildProvider();
        using var scope = provider.CreateScope();
        var directory = new TenantDirectory(scope.ServiceProvider.GetRequiredService<TenantsDbContext>());
        var ids = await directory.GetTenantUserIdsAsync(tenantId);

        // Assert
        Assert.Equal(new HashSet<Guid> { ownerId, recruiterId }, ids.ToHashSet());
    }

    [Fact]
    public async Task should_return_empty_for_a_tenant_with_no_users()
    {
        // Act
        await using var provider = BuildProvider();
        using var scope = provider.CreateScope();
        var directory = new TenantDirectory(scope.ServiceProvider.GetRequiredService<TenantsDbContext>());
        var ids = await directory.GetTenantUserIdsAsync(Guid.NewGuid());

        // Assert
        Assert.Empty(ids);
    }

    [Fact]
    public async Task should_find_an_active_member_of_the_tenant_by_name()
    {
        var tenantId = await SeedTenantAsync("Acme Inc", "acme-active");
        var userId = await SeedUserAsync(tenantId, "member@acme.test", "Mem", "Ber");

        Assert.Equal(new ActiveTenantUser(userId, "Mem", "Ber"), await GetActiveUserAsync(tenantId, userId));
    }

    [Fact]
    public async Task should_not_find_a_deactivated_user()
    {
        var tenantId = await SeedTenantAsync("Acme Inc", "acme-deactivated");
        var userId = await SeedUserAsync(tenantId, "former@acme.test", "For", "Mer");
        await DeactivateAsync(userId);

        Assert.Null(await GetActiveUserAsync(tenantId, userId));
    }

    [Fact]
    public async Task should_not_find_a_user_through_another_tenant()
    {
        var tenantId = await SeedTenantAsync("Acme Inc", "acme-member");
        var otherTenantId = await SeedTenantAsync("Globex", "globex-other");
        var userId = await SeedUserAsync(tenantId, "member@acme.test", "Mem", "Ber");

        Assert.Null(await GetActiveUserAsync(otherTenantId, userId));
    }

    private async Task<ActiveTenantUser?> GetActiveUserAsync(Guid tenantId, Guid userId)
    {
        await using var provider = BuildProvider();
        using var scope = provider.CreateScope();
        var directory = new TenantDirectory(scope.ServiceProvider.GetRequiredService<TenantsDbContext>());
        return await directory.GetActiveUserAsync(tenantId, userId);
    }

    private async Task DeactivateAsync(Guid userId)
    {
        await using var provider = BuildProvider();
        using var scope = provider.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = await userManager.FindByIdAsync(userId.ToString());
        user!.DeactivatedAtUtc = DateTime.UtcNow;
        Assert.True((await userManager.UpdateAsync(user)).Succeeded);
    }

    private async Task<Guid> SeedTenantAsync(string companyName, string slug)
    {
        await using var provider = BuildProvider();
        using var scope = provider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<TenantsDbContext>();
        var tenant = Tenant.Create(companyName, slug);
        db.Tenants.Add(tenant);
        await db.SaveChangesAsync();
        return tenant.Id;
    }

    private async Task<Guid> SeedUserAsync(Guid tenantId, string email, string firstName, string lastName)
    {
        await using var provider = BuildProvider();
        using var scope = provider.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            FirstName = firstName,
            LastName = lastName,
            TenantId = tenantId,
            CreatedAtUtc = DateTime.UtcNow
        };

        var created = await userManager.CreateAsync(user, TestPassword);
        Assert.True(created.Succeeded);
        return user.Id;
    }

    private ServiceProvider BuildProvider()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton<ICurrentTenant>(new FixedTenant(null));
        services.AddDbContext<TenantsDbContext>(options =>
            options.UseNpgsql(_fixture.ConnectionString,
                npgsql => npgsql.MigrationsHistoryTable("__EFMigrationsHistory", "tenants")));
        services.AddIdentityCore<ApplicationUser>()
            .AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<TenantsDbContext>();
        return services.BuildServiceProvider();
    }
}
