using System.Net;
using System.Net.Http.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Applications.Domain;
using Ats.Modules.Applications.Infrastructure;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Modules.Interviews.Infrastructure;
using Ats.Modules.Tenants.Infrastructure;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Api.IntegrationTests.Interviews;

// Shared by the room ticket and call connection tests.
internal static class InterviewRoomApiSetup
{
    // Inside the 10-minute lead window, so the room is open.
    public static DateTime StartingInFiveMinutes() => DateTime.UtcNow.AddMinutes(5);

    public static string TicketUrl(string roomToken) => $"/api/v1/interview-room/{roomToken}/ticket";

    public static string EndUrl(string roomToken) => $"/api/v1/interview-room/{roomToken}/end";

    // Booked a day earlier, so the minimum lead time allows a start minutes away.
    public static async Task<Interview> ScheduleAsync(
        AtsApiFactory factory, Guid tenantId, Guid accountId, IReadOnlyCollection<Guid> panel, DateTime startsAtUtc,
        Guid? jobId = null)
    {
        using var scope = factory.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId, "room-tests");

        var candidate = Candidate.Create(
            $"aday-{Guid.NewGuid():N}@example.test", "Jane", "Doe", candidateAccountId: accountId);
        var application = Application.Create(
            jobId ?? Guid.NewGuid(), candidate.Id, accountId, Guid.NewGuid(), $"{tenantId}/{candidate.Id}/cv.pdf");
        var applications = scope.ServiceProvider.GetRequiredService<ApplicationsDbContext>();
        applications.Candidates.Add(candidate);
        applications.Applications.Add(application);
        await applications.SaveChangesAsync();

        var interview = Interview.Schedule(
            application.Id, InterviewType.Technical, startsAtUtc, 30, panel, nowUtc: startsAtUtc.AddDays(-1));
        var interviews = scope.ServiceProvider.GetRequiredService<InterviewsDbContext>();
        interviews.Interviews.Add(interview);
        await interviews.SaveChangesAsync();

        return interview;
    }

    // As if a panel booked before the interviewer limit were all in the call already.
    public static void FillInterviewerSeats(AtsApiFactory factory, Guid interviewId, Guid tenantId)
    {
        var seats = factory.Services.GetRequiredService<InterviewRoomSeats>();
        var open = new InterviewRoomDecision(HasAccess: true, InterviewRoomState.Open, CanStay: true);
        for (var i = 0; i < Interview.MaxInterviewers; i++)
            seats.TryTake(
                interviewId, new InterviewRoomCaller(InterviewRoomRole.Interviewer, Guid.NewGuid(), tenantId),
                "Selin Kaya", $"elsewhere-{Guid.NewGuid()}", () => { }, open, DateTime.UtcNow.AddMinutes(15));
    }

    public static async Task<string> IssueTicketAsync(HttpClient client, string roomToken)
    {
        using var response = await client.PostAsync(TicketUrl(roomToken), content: null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<InterviewRoomTicketDto>();
        return body!.Ticket;
    }
}
