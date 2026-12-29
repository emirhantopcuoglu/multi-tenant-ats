using Ats.IntegrationTests.Shared;
using Ats.Modules.Applications.Application.Applications;
using Ats.Modules.Applications.Domain;
using Ats.Modules.Applications.Infrastructure;
using Ats.Shared.Infrastructure;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Ats.IntegrationTests.Applications;

// Each handler call gets its own context, like separate requests.
[Collection("Integration")]
public sealed class CompanyInterestTests
{
    private readonly PostgresContainerFixture _fixture;

    public CompanyInterestTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_keep_one_cv_download_for_a_repeat_right_after()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var applicationId = await SeedApplicationAsync(tenant);

        await DownloadCvAsync(tenant, applicationId);
        await DownloadCvAsync(tenant, applicationId);

        var stored = await LoadAsync(tenant, applicationId);
        Assert.NotNull(stored.FirstCvDownloadedAtUtc);
        var downloadedAt = Assert.Single(stored.CvDownloadsAtUtc);
        Assert.True(stored.LastCompanyActivityAtUtc >= downloadedAt);
    }

    [Fact]
    public async Task should_keep_every_later_cv_download_oldest_first()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var applicationId = await SeedApplicationAsync(tenant);
        await DownloadCvAsync(tenant, applicationId);
        var earlier = TwoMinutesAgo();
        await SetAsync(tenant, applicationId, nameof(Application.CvDownloadsAtUtc), new[] { earlier });

        await DownloadCvAsync(tenant, applicationId);

        var stored = await LoadAsync(tenant, applicationId);
        Assert.Equal(2, stored.CvDownloadsAtUtc.Length);
        Assert.Equal(earlier, stored.CvDownloadsAtUtc[0]);
        Assert.True(stored.CvDownloadsAtUtc[1] > earlier);
    }

    [Fact]
    public async Task should_keep_profile_views_apart_unless_they_repeat_right_after()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var applicationId = await SeedApplicationAsync(tenant);
        await ViewProfileAsync(tenant, applicationId);
        var earlier = TwoMinutesAgo();
        await SetAsync(tenant, applicationId, nameof(Application.ProfileViewsAtUtc), new[] { earlier });

        await ViewProfileAsync(tenant, applicationId);
        await ViewProfileAsync(tenant, applicationId);

        var stored = await LoadAsync(tenant, applicationId);
        Assert.NotNull(stored.FirstProfileViewedAtUtc);
        Assert.Equal(2, stored.ProfileViewsAtUtc.Length);
        Assert.Equal(earlier, stored.ProfileViewsAtUtc[0]);
        Assert.Empty(stored.CvDownloadsAtUtc);
    }

    [Fact]
    public async Task should_count_every_application_view_as_company_activity()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var applicationId = await SeedApplicationAsync(tenant);
        await ViewApplicationAsync(tenant, applicationId);
        var weekAgo = DateTime.UtcNow.AddDays(-7);
        await SetAsync(tenant, applicationId, nameof(Application.LastCompanyActivityAtUtc), weekAgo);

        await ViewApplicationAsync(tenant, applicationId);

        var stored = await LoadAsync(tenant, applicationId);
        Assert.NotNull(stored.FirstViewedAtUtc);
        Assert.True(stored.LastCompanyActivityAtUtc > weekAgo.AddDays(6));
    }

    // Only the first-time stamps change the application. Repeats would otherwise add an audit row and
    // a new ModifiedAtUtc on every page load.
    [Fact]
    public async Task should_keep_repeat_views_out_of_the_audit_log_and_modified_time()
    {
        // Arrange: every first-time stamp is already saved.
        var tenant = new FixedTenant(Guid.NewGuid());
        var applicationId = await SeedApplicationAsync(tenant);
        await ViewApplicationAsync(tenant, applicationId);
        await DownloadCvAsync(tenant, applicationId);
        await ViewProfileAsync(tenant, applicationId);
        var auditRowsBefore = await CountAuditRowsAsync(applicationId);
        var modifiedBefore = (await LoadAsync(tenant, applicationId)).ModifiedAtUtc;

        // Act
        await ViewApplicationAsync(tenant, applicationId);
        await DownloadCvAsync(tenant, applicationId);
        await ViewProfileAsync(tenant, applicationId);

        // Assert
        Assert.Equal(auditRowsBefore, await CountAuditRowsAsync(applicationId));
        Assert.Equal(modifiedBefore, (await LoadAsync(tenant, applicationId)).ModifiedAtUtc);
    }

    private async Task ViewApplicationAsync(FixedTenant tenant, Guid applicationId)
    {
        await using var db = NewDb(tenant);
        var handler = new MarkApplicationViewedHandler(
            db, new CapturingPublisher(), new FakeJobDirectory(null), new NullCurrentUser(),
            new InMemoryActivityLog([]), NullLogger<MarkApplicationViewedHandler>.Instance);
        Assert.True((await handler.Handle(new MarkApplicationViewedCommand(applicationId), CancellationToken.None)).IsSuccess);
    }

    private async Task DownloadCvAsync(FixedTenant tenant, Guid applicationId)
    {
        await using var db = NewDb(tenant);
        var handler = new MarkCvDownloadedHandler(db, new CapturingPublisher(), new FakeJobDirectory(null));
        Assert.True((await handler.Handle(new MarkCvDownloadedCommand(applicationId), CancellationToken.None)).IsSuccess);
    }

    private async Task ViewProfileAsync(FixedTenant tenant, Guid applicationId)
    {
        await using var db = NewDb(tenant);
        var handler = new MarkProfileViewedHandler(
            db, new CapturingPublisher(), new FakeJobDirectory(null), new NullCurrentUser(),
            new InMemoryActivityLog([]), NullLogger<MarkProfileViewedHandler>.Instance);
        Assert.True((await handler.Handle(new MarkProfileViewedCommand(applicationId), CancellationToken.None)).IsSuccess);
    }

    // Whole seconds, because Postgres keeps fewer digits than .NET.
    private static DateTime TwoMinutesAgo()
    {
        var time = DateTime.UtcNow.AddMinutes(-2);
        return new DateTime(time.Year, time.Month, time.Day, time.Hour, time.Minute, time.Second, DateTimeKind.Utc);
    }

    // Moves stored times back, standing in for an earlier view.
    private async Task SetAsync(FixedTenant tenant, Guid applicationId, string propertyName, object value)
    {
        await using var db = NewDb(tenant);
        var application = await db.Applications.SingleAsync(a => a.Id == applicationId);
        db.Entry(application).Property(propertyName).CurrentValue = value;
        await db.SaveChangesAsync();
    }

    private async Task<Guid> SeedApplicationAsync(FixedTenant tenant)
    {
        await using var db = NewDb(tenant);
        var application = Application.Create(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "cv/interest.pdf");
        db.Applications.Add(application);
        await db.SaveChangesAsync();
        return application.Id;
    }

    private async Task<Application> LoadAsync(FixedTenant tenant, Guid applicationId)
    {
        await using var db = NewDb(tenant);
        return await db.Applications.AsNoTracking().SingleAsync(a => a.Id == applicationId);
    }

    private async Task<int> CountAuditRowsAsync(Guid applicationId)
    {
        await using var db = NewDb(new FixedTenant(null));
        return await db.Set<AuditLogEntry>().CountAsync(e => e.ResourceId == applicationId.ToString());
    }

    // Same interceptor order as Program.cs: tenant, auditable fields, then the audit log.
    private ApplicationsDbContext NewDb(FixedTenant tenant)
    {
        var options = new DbContextOptionsBuilder<ApplicationsDbContext>(
                PostgresContainerFixture.BuildApplicationsOptions(_fixture.ConnectionString, tenant))
            .AddInterceptors(new AuditLogInterceptor(tenant, new NullCurrentUser(), new HttpContextAccessor()))
            .Options;
        return new ApplicationsDbContext(options, tenant);
    }
}
