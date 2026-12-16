using Ats.IntegrationTests.Shared;
using Ats.Modules.Applications.Application;
using Ats.Modules.Applications.Application.Applications;
using Ats.Modules.Applications.Domain;
using Ats.Modules.Applications.Infrastructure;

namespace Ats.IntegrationTests.Applications;

[Collection("Integration")]
public sealed class ResponseBadgeTests
{
    // The applications are made now, so reading the rate three weeks ahead makes them three weeks old.
    private static readonly TimeSpan ThreeWeeks = TimeSpan.FromDays(21);

    private readonly PostgresContainerFixture _fixture;

    public ResponseBadgeTests(PostgresContainerFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task should_give_the_badge_at_exactly_75_percent_of_20_applications()
    {
        // Arrange
        var tenantId = await SeedAsync(screened: 15, untouched: 5);

        // Act
        var withBadge = await BadgesAsync([tenantId], DateTime.UtcNow + ThreeWeeks);

        // Assert
        Assert.Contains(tenantId, withBadge);
    }

    [Fact]
    public async Task should_not_give_the_badge_below_75_percent_or_under_20_applications()
    {
        // Arrange: 14 of 20 is 70%; 19 of 19 is too few to judge
        var belowTarget = await SeedAsync(screened: 14, untouched: 6);
        var tooFew = await SeedAsync(screened: 19, untouched: 0);

        // Act
        var withBadge = await BadgesAsync([belowTarget, tooFew], DateTime.UtcNow + ThreeWeeks);

        // Assert
        Assert.Empty(withBadge);
    }

    [Fact]
    public async Task should_judge_each_company_on_its_own_applications()
    {
        // Arrange
        var answering = await SeedAsync(screened: 20, untouched: 0);
        var silent = await SeedAsync(screened: 0, untouched: 20);

        // Act
        var withBadge = await BadgesAsync([answering, silent], DateTime.UtcNow + ThreeWeeks);

        // Assert
        Assert.Equal([answering], withBadge);
    }

    [Fact]
    public async Task should_count_rejections_and_hires_as_answers_and_leave_withdrawn_applications_out()
    {
        // Arrange: counting the 10 withdrawn ones would make it 15 of 30
        var tenantId = await SeedAsync(screened: 5, untouched: 5, rejected: 5, hired: 5, withdrawn: 10);

        // Act
        var rate = await RateAsync(tenantId, DateTime.UtcNow + ThreeWeeks);

        // Assert
        Assert.Equal(20, rate.CountedApplications);
        Assert.Equal(15, rate.AnsweredApplications);
        Assert.Equal(75, rate.RatePercent);
        Assert.Equal(nameof(ResponseBadgeState.Earned), rate.State);
    }

    [Fact]
    public async Task should_count_only_applications_between_two_weeks_and_twelve_months_old()
    {
        // Arrange
        var tenantId = await SeedAsync(screened: 20, untouched: 0);
        var now = DateTime.UtcNow;

        // Act
        var tooRecent = await RateAsync(tenantId, now.AddDays(13));
        var counted = await RateAsync(tenantId, now + ThreeWeeks);
        var tooOld = await RateAsync(tenantId, now.AddMonths(12).AddDays(1));

        // Assert
        Assert.Equal(0, tooRecent.CountedApplications);
        Assert.Null(tooRecent.RatePercent);
        Assert.Equal(nameof(ResponseBadgeState.NotEnoughApplications), tooRecent.State);
        Assert.Equal(20, counted.CountedApplications);
        Assert.Equal(0, tooOld.CountedApplications);
    }

    [Fact]
    public async Task should_round_the_companys_rate_down_and_say_it_is_below_target()
    {
        // Arrange: 22 of 30 is 73.3%
        var tenantId = await SeedAsync(screened: 22, untouched: 8);

        // Act
        var rate = await RateAsync(tenantId, DateTime.UtcNow + ThreeWeeks);

        // Assert
        Assert.Equal(73, rate.RatePercent);
        Assert.Equal(nameof(ResponseBadgeState.BelowTarget), rate.State);
        Assert.Equal(ResponseBadge.MinimumApplications, rate.MinimumApplications);
        Assert.Equal(ResponseBadge.RequiredPercent, rate.RequiredPercent);
    }

    private async Task<IReadOnlySet<Guid>> BadgesAsync(IReadOnlyCollection<Guid> tenantIds, DateTime nowUtc)
    {
        // No tenant on the context: the public pages read across tenants.
        await using var db = NewDb(new FixedTenant(null));
        return await new ApplicationDirectory(db, new FakeJobDirectory(null))
            .GetTenantsWithResponseBadgeAsync(tenantIds, nowUtc);
    }

    private async Task<ResponseRateDto> RateAsync(Guid tenantId, DateTime nowUtc)
    {
        await using var db = NewDb(new FixedTenant(tenantId));
        var result = await new GetResponseRateHandler(db).Handle(new GetResponseRateQuery(nowUtc), CancellationToken.None);
        return result.Value;
    }

    // One job's pipeline in a new tenant, with one candidate per application.
    private async Task<Guid> SeedAsync(
        int screened, int untouched, int rejected = 0, int hired = 0, int withdrawn = 0)
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        await using var db = NewDb(tenant);
        var pipeline = Pipeline.CreateDefault(Guid.NewGuid());
        db.Pipelines.Add(pipeline);
        Guid StageOf(PipelineStageType type) => pipeline.Stages.First(s => s.Type == type).Id;

        void Add(int count, Action<Application> act)
        {
            for (var i = 0; i < count; i++)
            {
                var candidate = Candidate.Create($"{Guid.NewGuid():N}@acme.test", "Test", "Candidate");
                db.Candidates.Add(candidate);
                var application = Application.Create(
                    pipeline.JobId, candidate.Id, candidateAccountId: null, pipeline.InitialStage.Id, "cv/test.pdf");
                act(application);
                db.Applications.Add(application);
            }
        }

        Add(screened, a => a.MoveToStage(StageOf(PipelineStageType.Active)));
        Add(untouched, _ => { });
        Add(rejected, a => a.Reject("Not a fit.", StageOf(PipelineStageType.FinalRejected)));
        Add(hired, a => a.Hire(StageOf(PipelineStageType.FinalHired)));
        Add(withdrawn, a => a.Withdraw());
        await db.SaveChangesAsync();
        return tenant.TenantId!.Value;
    }

    private ApplicationsDbContext NewDb(FixedTenant tenant) =>
        new(PostgresContainerFixture.BuildApplicationsOptions(_fixture.ConnectionString, tenant), tenant);
}
