using System.Net.Http.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Jobs.Domain;
using Ats.Modules.Jobs.Infrastructure;
using Ats.Modules.Tenants.Domain;
using Ats.Modules.Tenants.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using static Ats.Api.IntegrationTests.Interviews.InterviewRoomApiSetup;

namespace Ats.Api.IntegrationTests.Interviews;

[Collection(ApiTestCollection.Name)]
public sealed class InterviewRoomLobbyApiTests
{
    private const string JobTitle = "Frontend Developer";

    private readonly AtsApiFactory _factory;

    public InterviewRoomLobbyApiTests(AtsApiFactory factory) => _factory = factory;

    // A candidate has no company, so a job lookup limited to the current one finds nothing for them.
    [Fact]
    public async Task both_sides_should_see_which_job_the_interview_is_for()
    {
        var tenantId = Guid.NewGuid();
        var (candidate, accountId) = await _factory.CreateCandidateClientAsync();
        var (interviewer, interviewerId) = await _factory.CreateCompanyClientAsync(Roles.HiringManager, tenantId);
        var interview = await ScheduleAsync(
            _factory, tenantId, accountId, [interviewerId], StartingInFiveMinutes(), await SeedJobAsync(tenantId));

        var seenByCandidate = await LobbyAsync(candidate, interview.RoomToken!);
        var seenByInterviewer = await LobbyAsync(interviewer, interview.RoomToken!);

        Assert.Equal(JobTitle, seenByInterviewer.JobTitle);
        Assert.Equal(JobTitle, seenByCandidate.JobTitle);
    }

    private async Task<Guid> SeedJobAsync(Guid tenantId)
    {
        using var scope = _factory.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId, "room-lobby-tests");
        var job = Job.Create(
            JobTitle, "Build the candidate portal", "Engineering", "İzmir", "Türkiye",
            EmploymentType.FullTime, ExperienceLevel.Mid, WorkArrangement.Remote, null, Guid.NewGuid());
        var db = scope.ServiceProvider.GetRequiredService<JobsDbContext>();
        db.Jobs.Add(job);
        await db.SaveChangesAsync();
        return job.Id;
    }

    private static async Task<InterviewRoomDto> LobbyAsync(HttpClient client, string roomToken) =>
        (await client.GetFromJsonAsync<InterviewRoomDto>($"/api/v1/interview-room/{roomToken}"))!;
}
