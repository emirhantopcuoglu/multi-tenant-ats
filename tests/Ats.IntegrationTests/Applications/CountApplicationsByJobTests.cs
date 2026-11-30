using Ats.IntegrationTests.Shared;
using Ats.Modules.Applications.Application;
using Ats.Modules.Applications.Domain;
using Ats.Modules.Applications.Infrastructure;

namespace Ats.IntegrationTests.Applications;

[Collection("Integration")]
public sealed class CountApplicationsByJobTests
{
    private readonly PostgresContainerFixture _fixture;

    public CountApplicationsByJobTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_count_each_jobs_applications_in_the_current_tenant()
    {
        // Arrange: two applications for one job, one for another, none for a third. Another tenant
        // has an application for the first job id, which must not count.
        var tenant = new FixedTenant(Guid.NewGuid());
        var busyJob = Guid.NewGuid();
        var quietJob = Guid.NewGuid();
        var emptyJob = Guid.NewGuid();

        await using (var db = NewDb(tenant))
        {
            var first = AddCandidate(db, "first@acme.test");
            var second = AddCandidate(db, "second@acme.test");
            db.Applications.Add(NewApplication(busyJob, first.Id));
            db.Applications.Add(NewApplication(busyJob, second.Id));
            db.Applications.Add(NewApplication(quietJob, first.Id));
            await db.SaveChangesAsync();
        }

        await using (var db = NewDb(new FixedTenant(Guid.NewGuid())))
        {
            var outsider = AddCandidate(db, "count@globex.test");
            db.Applications.Add(NewApplication(busyJob, outsider.Id));
            await db.SaveChangesAsync();
        }

        // Act
        await using var readDb = NewDb(tenant);
        var counts = await new ApplicationDirectory(readDb, new FakeJobDirectory(null))
            .CountApplicationsByJobAsync([busyJob, quietJob, emptyJob]);

        // Assert
        Assert.Equal(2, counts[busyJob]);
        Assert.Equal(1, counts[quietJob]);
        Assert.False(counts.ContainsKey(emptyJob));
    }

    private static Candidate AddCandidate(ApplicationsDbContext db, string email)
    {
        var candidate = Candidate.Create(email, "Test", "Candidate");
        db.Candidates.Add(candidate);
        return candidate;
    }

    private static Application NewApplication(Guid jobId, Guid candidateId) =>
        Application.Create(
            jobId: jobId, candidateId: candidateId, candidateAccountId: null,
            initialStageId: Guid.NewGuid(), cvFileKey: "cv/test.pdf");

    private ApplicationsDbContext NewDb(FixedTenant tenant) =>
        new(PostgresContainerFixture.BuildApplicationsOptions(_fixture.ConnectionString, tenant), tenant);
}
