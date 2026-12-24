using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Tenants.Domain;
using static Ats.Api.IntegrationTests.Interviews.InterviewRoomApiSetup;

namespace Ats.Api.IntegrationTests.Interviews;

// Ending the call for everyone, through the real controller and sign-in. What it does to a call in
// progress is in the hub tests.
[Collection(ApiTestCollection.Name)]
public sealed class InterviewRoomEndApiTests
{
    private readonly AtsApiFactory _factory;

    public InterviewRoomEndApiTests(AtsApiFactory factory) => _factory = factory;

    [Fact]
    public async Task a_panel_member_should_close_the_room_for_good()
    {
        var room = await NewRoomAsync(StartingInFiveMinutes());
        Assert.True((await RoomAsync(room.Interviewer, room.Token)).GetProperty("canEndForEveryone").GetBoolean());

        using var response = await room.Interviewer.PostAsync(EndUrl(room.Token), content: null);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal("Ended", (await RoomAsync(room.Candidate, room.Token)).GetProperty("state").GetString());
        using var ticket = await room.Candidate.PostAsync(TicketUrl(room.Token), content: null);
        await AssertErrorAsync(ticket, HttpStatusCode.Conflict, "interview.room_not_open");
    }

    [Fact]
    public async Task the_candidate_should_not_end_the_call_for_the_others()
    {
        var room = await NewRoomAsync(StartingInFiveMinutes());
        Assert.False((await RoomAsync(room.Candidate, room.Token)).GetProperty("canEndForEveryone").GetBoolean());

        using var response = await room.Candidate.PostAsync(EndUrl(room.Token), content: null);

        await AssertErrorAsync(response, HttpStatusCode.Forbidden, "interview.room_end_not_allowed");
        Assert.Equal("Open", (await RoomAsync(room.Candidate, room.Token)).GetProperty("state").GetString());
    }

    [Fact]
    public async Task a_company_user_who_is_not_on_the_panel_should_not_find_the_room()
    {
        var room = await NewRoomAsync(StartingInFiveMinutes());
        var (admin, _) = await _factory.CreateCompanyClientAsync(Roles.Admin, room.TenantId);

        using var response = await admin.PostAsync(EndUrl(room.Token), content: null);

        await AssertErrorAsync(response, HttpStatusCode.NotFound, "interview.not_found");
        Assert.Equal("Open", (await RoomAsync(room.Interviewer, room.Token)).GetProperty("state").GetString());
    }

    [Fact]
    public async Task a_room_that_has_not_opened_should_not_be_ended()
    {
        var room = await NewRoomAsync(DateTime.UtcNow.AddDays(1));

        using var response = await room.Interviewer.PostAsync(EndUrl(room.Token), content: null);

        await AssertErrorAsync(response, HttpStatusCode.Conflict, "interview.room_not_open");
    }

    [Fact]
    public async Task ending_it_again_should_change_nothing()
    {
        // Two interviewers may press it at about the same time.
        var room = await NewRoomAsync(StartingInFiveMinutes());
        using var first = await room.Interviewer.PostAsync(EndUrl(room.Token), content: null);

        using var second = await room.Interviewer.PostAsync(EndUrl(room.Token), content: null);

        Assert.Equal(HttpStatusCode.NoContent, second.StatusCode);
        Assert.Equal("Ended", (await RoomAsync(room.Candidate, room.Token)).GetProperty("state").GetString());
    }

    [Fact]
    public async Task moving_the_interview_should_open_its_room_again()
    {
        var room = await NewRoomAsync(StartingInFiveMinutes());
        using var end = await room.Interviewer.PostAsync(EndUrl(room.Token), content: null);

        using var moved = await room.Interviewer.PutAsJsonAsync(
            $"/api/v1/interviews/{room.InterviewId}/reschedule",
            new { scheduledAtUtc = DateTime.UtcNow.AddDays(2), durationMinutes = 30 });

        Assert.Equal(HttpStatusCode.NoContent, moved.StatusCode);
        Assert.Equal("TooEarly", (await RoomAsync(room.Candidate, room.Token)).GetProperty("state").GetString());
    }

    private async Task<Room> NewRoomAsync(DateTime startsAtUtc)
    {
        var tenantId = Guid.NewGuid();
        var (candidate, accountId) = await _factory.CreateCandidateClientAsync();
        var (interviewer, interviewerId) = await _factory.CreateCompanyClientAsync(Roles.HiringManager, tenantId);
        var interview = await ScheduleAsync(_factory, tenantId, accountId, [interviewerId], startsAtUtc);
        return new Room(interview.RoomToken!, interview.Id, tenantId, candidate, interviewer);
    }

    private static async Task<JsonElement> RoomAsync(HttpClient client, string roomToken)
    {
        using var response = await client.GetAsync($"/api/v1/interview-room/{roomToken}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return body.RootElement.Clone();
    }

    private static async Task AssertErrorAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(code, body.RootElement.GetProperty("code").GetString());
    }

    private sealed record Room(
        string Token, Guid InterviewId, Guid TenantId, HttpClient Candidate, HttpClient Interviewer);
}
