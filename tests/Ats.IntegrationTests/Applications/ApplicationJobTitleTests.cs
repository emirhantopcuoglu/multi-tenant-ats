using Ats.IntegrationTests.Shared;
using Ats.Modules.Applications.Application.Applications;
using Ats.Modules.Applications.Domain;
using Ats.Modules.Applications.Infrastructure;
using Ats.Shared.Contracts.Jobs;

namespace Ats.IntegrationTests.Applications;

// The title comes from the Jobs port, so the list no longer depends on which jobs the page loaded.
[Collection("Integration")]
public sealed class ApplicationJobTitleTests
{
    private readonly PostgresContainerFixture _fixture;

    public ApplicationJobTitleTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task the_list_and_the_detail_should_carry_the_job_title()
    {
        // Arrange
        var tenant = new FixedTenant(Guid.NewGuid());
        var jobId = Guid.NewGuid();
        Guid applicationId;
        await using (var db = NewDb(tenant))
        {
            var pipeline = Pipeline.CreateDefault(jobId);
            var candidate = Candidate.Create("ada@acme.test", "Ada", "Lovelace");
            var application = Application.Create(
                jobId, candidate.Id, candidateAccountId: null, pipeline.InitialStage.Id, "cv/ada.pdf");
            db.Pipelines.Add(pipeline);
            db.Candidates.Add(candidate);
            db.Applications.Add(application);
            await db.SaveChangesAsync();
            applicationId = application.Id;
        }
        var jobs = new FakeJobDirectory(new JobSummary(jobId, "Veri Analisti", "veri-analisti-1a2b3c4d", tenant.TenantId!.Value));

        // Act
        await using var readDb = NewDb(tenant);
        var list = await new ListApplicationsHandler(readDb, jobs).Handle(new ListApplicationsQuery(), CancellationToken.None);
        var detail = await new GetApplicationByIdHandler(readDb, jobs)
            .Handle(new GetApplicationByIdQuery(applicationId), CancellationToken.None);

        // Assert
        Assert.Equal("Veri Analisti", Assert.Single(list.Value.Items).JobTitle);
        Assert.Equal("Veri Analisti", detail.Value.JobTitle);
    }

    private ApplicationsDbContext NewDb(FixedTenant tenant) =>
        new(PostgresContainerFixture.BuildApplicationsOptions(_fixture.ConnectionString, tenant), tenant);
}
