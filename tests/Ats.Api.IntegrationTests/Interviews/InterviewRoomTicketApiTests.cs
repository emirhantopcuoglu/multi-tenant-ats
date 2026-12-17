using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Applications.Domain;
using Ats.Modules.Applications.Infrastructure;
using Ats.Modules.CandidateAccounts.Infrastructure;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Modules.Interviews.Infrastructure;
using Ats.Modules.Tenants.Domain;
using Ats.Modules.Tenants.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Api.IntegrationTests.Interviews;

// Through the real controller, sign-in checks and Redis: the token type has to become the right seat.
[Collection(ApiTestCollection.Name)]
public sealed class InterviewRoomTicketApiTests
{
    private readonly AtsApiFactory _factory;

    public InterviewRoomTicketApiTests(AtsApiFactory factory) => _factory = factory;

    [Fact]
    public async Task the_candidate_should_get_a_ticket_for_the_candidate_seat()
    {
        var tenantId = Guid.NewGuid();
        var (candidate, accountId) = await _factory.CreateCandidateClientAsync();
        var roomToken = await ScheduleAsync(tenantId, accountId, [Guid.NewGuid()], StartingInFiveMinutes());

        var claims = await ConsumeAsync(await IssueTicketAsync(candidate, roomToken));

        var expected = new InterviewRoomCaller(InterviewRoomRole.Candidate, accountId, TenantId: null);
        Assert.Equal(new InterviewRoomTicketClaims(roomToken, expected), claims);
    }

    [Fact]
    public async Task a_panel_member_should_get_a_ticket_for_a_panel_seat()
    {
        var tenantId = Guid.NewGuid();
        var (_, accountId) = await _factory.CreateCandidateClientAsync();
        var (interviewer, userId) = await _factory.CreateCompanyClientAsync(Roles.HiringManager, tenantId);
        var roomToken = await ScheduleAsync(tenantId, accountId, [userId], StartingInFiveMinutes());

        var claims = await ConsumeAsync(await IssueTicketAsync(interviewer, roomToken));

        Assert.Equal(new InterviewRoomCaller(InterviewRoomRole.Interviewer, userId, tenantId), claims?.Caller);
    }

    [Fact]
    public async Task an_admin_who_is_not_on_the_panel_should_not_find_the_room()
    {
        var tenantId = Guid.NewGuid();
        var (_, accountId) = await _factory.CreateCandidateClientAsync();
        var (admin, _) = await _factory.CreateCompanyClientAsync(Roles.Admin, tenantId);
        var roomToken = await ScheduleAsync(tenantId, accountId, [Guid.NewGuid()], StartingInFiveMinutes());

        using var response = await admin.PostAsync(TicketUrl(roomToken), content: null);

        await AssertErrorAsync(response, HttpStatusCode.NotFound, "interview.not_found");
    }

    [Fact]
    public async Task a_frozen_candidate_should_not_find_the_room()
    {
        // Freezing keeps the session, so the account can reactivate itself; only the status check stops it.
        var tenantId = Guid.NewGuid();
        var (candidate, accountId) = await _factory.CreateCandidateClientAsync();
        var roomToken = await ScheduleAsync(tenantId, accountId, [Guid.NewGuid()], StartingInFiveMinutes());
        await FreezeAsync(accountId);

        using var response = await candidate.PostAsync(TicketUrl(roomToken), content: null);

        await AssertErrorAsync(response, HttpStatusCode.NotFound, "interview.not_found");
    }

    [Fact]
    public async Task a_deactivated_interviewer_should_be_turned_away()
    {
        var tenantId = Guid.NewGuid();
        var (_, accountId) = await _factory.CreateCandidateClientAsync();
        var (interviewer, userId) = await _factory.CreateCompanyClientAsync(Roles.HiringManager, tenantId);
        var roomToken = await ScheduleAsync(tenantId, accountId, [userId], StartingInFiveMinutes());
        await _factory.DeactivateCompanyUserAsync(userId);

        using var response = await interviewer.PostAsync(TicketUrl(roomToken), content: null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task a_room_that_has_not_opened_should_refuse_a_ticket()
    {
        var tenantId = Guid.NewGuid();
        var (candidate, accountId) = await _factory.CreateCandidateClientAsync();
        var roomToken = await ScheduleAsync(tenantId, accountId, [Guid.NewGuid()], DateTime.UtcNow.AddDays(1));

        using var response = await candidate.PostAsync(TicketUrl(roomToken), content: null);

        await AssertErrorAsync(response, HttpStatusCode.Conflict, "interview.room_not_open");
    }

    // Inside the 10-minute lead window, so the room is open.
    private static DateTime StartingInFiveMinutes() => DateTime.UtcNow.AddMinutes(5);

    private static string TicketUrl(string roomToken) => $"/api/v1/interview-room/{roomToken}/ticket";

    // Booked a day earlier, so the minimum lead time allows a start minutes away.
    private async Task<string> ScheduleAsync(
        Guid tenantId, Guid accountId, IReadOnlyCollection<Guid> panel, DateTime startsAtUtc)
    {
        using var scope = _factory.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetTenant(tenantId, "room-tests");

        var candidate = Candidate.Create(
            $"aday-{Guid.NewGuid():N}@example.test", "Jane", "Doe", candidateAccountId: accountId);
        var application = Application.Create(
            Guid.NewGuid(), candidate.Id, accountId, Guid.NewGuid(), $"{tenantId}/{candidate.Id}/cv.pdf");
        var applications = scope.ServiceProvider.GetRequiredService<ApplicationsDbContext>();
        applications.Candidates.Add(candidate);
        applications.Applications.Add(application);
        await applications.SaveChangesAsync();

        var interview = Interview.Schedule(
            application.Id, InterviewType.Technical, startsAtUtc, 30, panel, nowUtc: startsAtUtc.AddDays(-1));
        var interviews = scope.ServiceProvider.GetRequiredService<InterviewsDbContext>();
        interviews.Interviews.Add(interview);
        await interviews.SaveChangesAsync();

        return interview.RoomToken!;
    }

    private async Task FreezeAsync(Guid accountId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CandidateAccountsDbContext>();
        var account = await db.CandidateAccounts.SingleAsync(a => a.Id == accountId);
        account.Freeze();
        await db.SaveChangesAsync();
    }

    private static async Task<string> IssueTicketAsync(HttpClient client, string roomToken)
    {
        using var response = await client.PostAsync(TicketUrl(roomToken), content: null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<InterviewRoomTicketDto>();
        return body!.Ticket;
    }

    private Task<InterviewRoomTicketClaims?> ConsumeAsync(string ticket) =>
        _factory.Services.GetRequiredService<IInterviewRoomTicketStore>().ConsumeAsync(ticket);

    private static async Task AssertErrorAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(code, body.RootElement.GetProperty("code").GetString());
    }
}
