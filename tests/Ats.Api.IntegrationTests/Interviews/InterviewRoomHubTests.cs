using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Net.WebSockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.Channels;
using Ats.Api.Extensions;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Interviews.Api;
using Ats.Modules.Interviews.Api.Authorization;
using Ats.Modules.Interviews.Application;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Modules.Tenants.Domain;
using Ats.Shared.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Serilog.Events;
using static Ats.Api.IntegrationTests.Interviews.InterviewRoomApiSetup;

namespace Ats.Api.IntegrationTests.Interviews;

// Over a real WebSocket through the whole pipeline: the ticket sign-in, the hub's own checks and the seats.
[Collection(ApiTestCollection.Name)]
public sealed class InterviewRoomHubTests
{
    private const string LocalBaseAddress = "http://localhost";
    private static readonly TimeSpan WaitLimit = TimeSpan.FromSeconds(10);
    private static readonly SessionDescription Offer = new("offer", "v=0 offer");
    private static readonly SessionDescription Answer = new("answer", "v=0 answer");

    private readonly AtsApiFactory _factory;

    public InterviewRoomHubTests(AtsApiFactory factory) => _factory = factory;

    [Fact]
    public async Task joining_should_show_who_is_in_the_room_and_tell_the_others()
    {
        var room = await NewRoomAsync();

        await using var candidate = await JoinAsync(await IssueTicketAsync(room.Candidate, room.Token));
        var candidateJoined = await candidate.NextAsync<Joined>();
        await using var interviewer = await JoinAsync(await IssueTicketAsync(room.Interviewer, room.Token));
        var interviewerJoined = await interviewer.NextAsync<Joined>();
        var change = await candidate.NextAsync<RoomParticipants>();

        var candidateSeat = CandidateSeat(candidateJoined.SessionId);
        var interviewerSeat = InterviewerSeat(interviewerJoined.SessionId);
        Assert.Equal([candidateSeat], candidateJoined.Room.Participants);
        Assert.Equal([candidateSeat, interviewerSeat], interviewerJoined.Room.Participants);
        Assert.Equal([candidateSeat, interviewerSeat], change.Participants);
        Assert.True(change.Version > candidateJoined.Room.Version);
    }

    // The relay reads the expiry from the username and checks the HMAC with the same secret.
    [Fact]
    public async Task joining_should_hand_out_a_relay_credential_good_until_the_stay_limit()
    {
        var room = await NewRoomAsync();

        await using var candidate = await JoinAsync(await IssueTicketAsync(room.Candidate, room.Token));
        var joined = await candidate.NextAsync<Joined>();

        var expiresAt = (long)(room.StayUntilUtc - DateTime.UnixEpoch).TotalSeconds;
        Assert.Equal([AtsApiFactory.TurnUrl], joined.Relay.Urls);
        Assert.StartsWith($"{expiresAt}:", joined.Relay.Username);
        var signature = HMACSHA1.HashData(
            Encoding.UTF8.GetBytes(AtsApiFactory.TurnSecret), Encoding.UTF8.GetBytes(joined.Relay.Username));
        Assert.Equal(Convert.ToBase64String(signature), joined.Relay.Credential);
    }

    [Fact]
    public async Task a_message_should_reach_the_named_session_with_the_sender_set_by_the_server()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());
        var candidate = new IceCandidate("candidate:1 1 udp 2122260223 203.0.113.7 49152 typ relay", "0", 0, "f00d");

        await call.Candidate.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), call.InterviewerSession, Offer);
        await call.Interviewer.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendIceCandidate), call.CandidateSession, candidate);

        Assert.Equal(new Relayed(call.CandidateSession, Offer), await call.Interviewer.NextAsync<Relayed>());
        Assert.Equal(new Relayed(call.InterviewerSession, candidate), await call.Candidate.NextAsync<Relayed>());
    }

    [Fact]
    public async Task turning_a_camera_on_or_off_should_be_told_to_the_others()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());

        await call.Candidate.Connection.InvokeAsync(nameof(InterviewRoomHub.SetCameraOn), true);
        var on = await call.Interviewer.NextAsync<RoomParticipants>();
        await call.Candidate.Connection.InvokeAsync(nameof(InterviewRoomHub.SetCameraOn), false);
        var off = await call.Interviewer.NextAsync<RoomParticipants>();

        Assert.True(on.Participants.Single(seat => seat.SessionId == call.CandidateSession).IsCameraOn);
        Assert.False(off.Participants.Single(seat => seat.SessionId == call.CandidateSession).IsCameraOn);
    }

    [Fact]
    public async Task the_room_should_hear_when_someone_shares_their_screen()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());

        await call.Candidate.Connection.InvokeAsync(nameof(InterviewRoomHub.SetSharingScreen), true);
        var sharing = await call.Interviewer.NextAsync<RoomParticipants>();
        await call.Candidate.Connection.InvokeAsync(nameof(InterviewRoomHub.SetSharingScreen), false);
        var stopped = await call.Interviewer.NextAsync<RoomParticipants>();

        Assert.True(sharing.Participants.Single(seat => seat.SessionId == call.CandidateSession).IsSharingScreen);
        Assert.False(stopped.Participants.Single(seat => seat.SessionId == call.CandidateSession).IsSharingScreen);
    }

    [Fact]
    public async Task someone_joining_later_should_see_whose_camera_is_already_on()
    {
        var room = await NewRoomAsync();
        await using var candidate = await JoinAsync(await IssueTicketAsync(room.Candidate, room.Token));
        await candidate.Connection.InvokeAsync(nameof(InterviewRoomHub.SetCameraOn), true);

        await using var interviewer = await JoinAsync(await IssueTicketAsync(room.Interviewer, room.Token));
        var joined = await interviewer.NextAsync<Joined>();

        Assert.True(joined.Room.Participants.Single(seat => seat.Role == InterviewRoomRole.Candidate).IsCameraOn);
    }

    [Fact]
    public async Task a_message_should_not_reach_a_session_in_another_room()
    {
        await using var first = await JoinBothAsync(await NewRoomAsync());
        await using var second = await JoinBothAsync(await NewRoomAsync());

        await first.Candidate.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), second.InterviewerSession, Offer);
        await second.Candidate.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), second.InterviewerSession, Answer);

        // One connection gets its messages in order, so a stray one would come first.
        Assert.Equal(new Relayed(second.CandidateSession, Answer), await second.Interviewer.NextAsync<Relayed>());
    }

    [Fact]
    public async Task a_message_to_the_senders_own_session_should_go_nowhere()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());

        await call.Candidate.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), call.CandidateSession, Offer);
        await call.Interviewer.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), call.CandidateSession, Answer);

        Assert.Equal(new Relayed(call.InterviewerSession, Answer), await call.Candidate.NextAsync<Relayed>());
    }

    [Fact]
    public async Task a_message_that_is_not_an_offer_or_an_answer_should_be_rejected()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());

        var error = await Assert.ThrowsAsync<HubException>(() => call.Candidate.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), call.InterviewerSession, new SessionDescription("rollback", "v=0")));

        Assert.Contains("interview.room_message_invalid", error.Message);
    }

    [Fact]
    public async Task many_messages_at_once_should_get_through_up_to_the_limit()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());

        await SendCandidatesAsync(call.Candidate, InterviewRoomMessageLimit.Burst, call.InterviewerSession);

        for (var i = 0; i < InterviewRoomMessageLimit.Burst; i++)
            await call.Interviewer.NextAsync<Relayed>();
        Assert.Equal(HubConnectionState.Connected, call.Candidate.Connection.State);
    }

    [Fact]
    public async Task someone_flooding_the_call_should_be_cut_off_and_only_them()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());

        await SendCandidatesAsync(call.Candidate, 2 * InterviewRoomMessageLimit.Burst);

        await call.Candidate.Closed.WaitAsync(WaitLimit);
        var change = await call.Interviewer.NextAsync<RoomParticipants>();
        Assert.Contains(CandidateSeat(call.CandidateSession, isConnected: false), change.Participants);
        // Still with their whole allowance; the last call fails if that got them cut off too.
        await SendCandidatesAsync(call.Interviewer, InterviewRoomMessageLimit.Burst - 1);
        await call.Interviewer.Connection.InvokeAsync(nameof(InterviewRoomHub.SetCameraOn), true);
    }

    [Fact]
    public async Task connecting_again_should_be_no_fresh_start_for_someone_cut_off()
    {
        var room = await NewRoomAsync();
        await using var first = await JoinAsync(await IssueTicketAsync(room.Candidate, room.Token));
        await SendCandidatesAsync(first, 2 * InterviewRoomMessageLimit.Burst);
        await first.Closed.WaitAsync(WaitLimit);

        await using var second = await JoinAsync(await IssueTicketAsync(room.Candidate, room.Token));
        await SendCandidatesAsync(second, InterviewRoomMessageLimit.Burst);

        await second.Closed.WaitAsync(WaitLimit);
    }

    // SignalR still handles what had arrived before it hung up.
    [Fact]
    public async Task cutting_someone_off_should_take_one_line_in_the_log()
    {
        var log = new CapturingLogger();
        await using var factory = _factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddSingleton<ILogger<InterviewRoomMessageLimit>>(log)));
        var room = await NewRoomAsync();
        await using var candidate = await JoinAsync(
            await IssueTicketAsync(room.Candidate, room.Token), factory.Server, LocalBaseAddress);

        await SendCandidatesAsync(candidate, 2 * InterviewRoomMessageLimit.Burst);

        await candidate.Closed.WaitAsync(WaitLimit);
        Assert.Single(log.Lines);
    }

    [Fact]
    public async Task joining_from_another_tab_should_be_refused_until_the_person_agrees_to_move()
    {
        var room = await NewRoomAsync();
        await using var call = await JoinBothAsync(room);

        await using var newTab = await JoinAsync(await IssueTicketAsync(room.Candidate, room.Token));

        Assert.Contains(InterviewErrors.RoomJoinedElsewhere.Code, (await newTab.ClosedWithErrorAsync()).Message);
        await call.Interviewer.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), call.CandidateSession, Offer);
        Assert.Equal(new Relayed(call.InterviewerSession, Offer), await call.Candidate.NextAsync<Relayed>());
    }

    [Fact]
    public async Task moving_here_should_close_the_other_tab_and_join_with_a_new_session()
    {
        var room = await NewRoomAsync();
        await using var call = await JoinBothAsync(room);

        await using var newTab = await JoinAsync(
            await IssueTicketAsync(room.Candidate, room.Token), isMovingHere: true);
        var newSession = (await newTab.NextAsync<Joined>()).SessionId;

        await call.Candidate.Closed.WaitAsync(WaitLimit);
        var change = await call.Interviewer.NextAsync<RoomParticipants>();
        Assert.Equal([CandidateSeat(newSession), InterviewerSeat(call.InterviewerSession)], change.Participants);

        // The old tab's session is gone, so a late message for it reaches nobody.
        await call.Interviewer.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), call.CandidateSession, Offer);
        await call.Interviewer.Connection.InvokeAsync(nameof(InterviewRoomHub.SendDescription), newSession, Answer);
        Assert.Equal(new Relayed(call.InterviewerSession, Answer), await newTab.NextAsync<Relayed>());
    }

    [Fact]
    public async Task the_old_tab_coming_back_after_the_call_moved_should_be_turned_away()
    {
        var room = await NewRoomAsync();
        await using var call = await JoinBothAsync(room);
        await using var newTab = await JoinAsync(
            await IssueTicketAsync(room.Candidate, room.Token), isMovingHere: true);
        await call.Candidate.Closed.WaitAsync(WaitLimit);

        await using var oldTab = await JoinAsync(
            await IssueTicketAsync(room.Candidate, room.Token), call.CandidateSession);

        Assert.Contains(InterviewErrors.RoomJoinedElsewhere.Code, (await oldTab.ClosedWithErrorAsync()).Message);
    }

    [Fact]
    public async Task leaving_should_free_the_seat_at_once_and_tell_the_others()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());

        await call.Candidate.Connection.InvokeAsync(nameof(InterviewRoomHub.Leave));

        var change = await call.Interviewer.NextAsync<RoomParticipants>();
        Assert.Equal([InterviewerSeat(call.InterviewerSession)], change.Participants);
    }

    [Fact]
    public async Task a_connection_that_just_closes_should_keep_its_seat_for_a_return()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());

        await call.Candidate.Connection.StopAsync();

        var change = await call.Interviewer.NextAsync<RoomParticipants>();
        Assert.Equal(
            [CandidateSeat(call.CandidateSession, isConnected: false), InterviewerSeat(call.InterviewerSession)],
            change.Participants);
    }

    [Fact]
    public async Task coming_back_with_the_held_session_should_carry_on_with_it()
    {
        // Arrange: the candidate dropped, and a message was sent their way while they were gone
        var room = await NewRoomAsync();
        await using var call = await JoinBothAsync(room);
        await call.Candidate.Connection.StopAsync();
        await call.Interviewer.NextAsync<RoomParticipants>();
        await call.Interviewer.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), call.CandidateSession, Offer);

        // Act
        await using var back = await JoinAsync(await IssueTicketAsync(room.Candidate, room.Token), call.CandidateSession);

        // Assert: the same session, shown as connected again, and only what is sent from now on arrives
        Assert.Equal(call.CandidateSession, (await back.NextAsync<Joined>()).SessionId);
        var change = await call.Interviewer.NextAsync<RoomParticipants>();
        Assert.Contains(CandidateSeat(call.CandidateSession), change.Participants);
        await call.Interviewer.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), call.CandidateSession, Answer);
        Assert.Equal(new Relayed(call.InterviewerSession, Answer), await back.NextAsync<Relayed>());
    }

    [Fact]
    public async Task a_held_seat_should_be_freed_and_announced_once_the_hold_runs_out()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());
        await call.Candidate.Connection.StopAsync();
        await call.Interviewer.NextAsync<RoomParticipants>();

        var sweeper = Assert.Single(_factory.Services.GetServices<IHostedService>().OfType<InterviewRoomAccessSweeper>());
        await sweeper.SweepAsync(DateTime.UtcNow + InterviewRoomSeats.HoldAfterDrop + TimeSpan.FromSeconds(1));

        var change = await call.Interviewer.NextAsync<RoomParticipants>();
        Assert.Equal([InterviewerSeat(call.InterviewerSession)], change.Participants);
    }

    [Fact]
    public async Task a_ticket_should_open_one_connection_only()
    {
        var room = await NewRoomAsync();
        var ticket = await IssueTicketAsync(room.Candidate, room.Token);
        await using var candidate = await JoinAsync(ticket);

        await AssertRefusedAsync(_factory.Server, "ws://localhost", ticket, AtsApiFactory.SpaOrigin);
    }

    [Theory]
    [InlineData("https://evil.test")]
    [InlineData(null)]
    public async Task a_handshake_from_another_origin_should_be_refused_and_leave_the_ticket_unused(string? origin)
    {
        var room = await NewRoomAsync();
        var ticket = await IssueTicketAsync(room.Candidate, room.Token);

        await AssertRefusedAsync(_factory.Server, "ws://localhost", ticket, origin);

        await using var candidate = await JoinAsync(ticket);
        await candidate.NextAsync<Joined>();
    }

    [Fact]
    public async Task handshakes_should_be_limited_per_ip()
    {
        var clientIp = ExternalClientIpStartupFilter.NextClientIp();
        var limit = _factory.Services.GetRequiredService<IConfiguration>()
            .GetSection(RateLimitingOptions.SectionName).Get<RateLimitingOptions>()!.CallConnectionPermitLimit;

        for (var i = 0; i < limit; i++)
            await AssertRefusedAsync(
                _factory.Server, "ws://localhost", "not-a-ticket", AtsApiFactory.SpaOrigin, clientIp: clientIp);

        await AssertRefusedAsync(
            _factory.Server, "ws://localhost", "not-a-ticket", AtsApiFactory.SpaOrigin,
            HttpStatusCode.TooManyRequests, clientIp);
    }

    // No other transport, so the ticket never has to travel in more than one request.
    [Fact]
    public async Task the_hub_should_offer_websockets_only()
    {
        var room = await NewRoomAsync();
        var ticket = await IssueTicketAsync(room.Candidate, room.Token);
        using var request = new HttpRequestMessage(HttpMethod.Post,
            $"{InterviewRoomCallExtensions.HubPath}/negotiate?{InterviewRoomTicketAuthenticationHandler.TicketQueryKey}={ticket}");
        request.Headers.Add("Origin", AtsApiFactory.SpaOrigin);

        using var response = await _factory.CreateClient().SendAsync(request);

        var negotiation = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(
            ["WebSockets"],
            negotiation.GetProperty("availableTransports").EnumerateArray()
                .Select(transport => transport.GetProperty("transport").GetString()));
    }

    [Fact]
    public async Task plain_http_should_be_refused_away_from_localhost_and_leave_the_ticket_unused()
    {
        await using var factory = _factory.WithWebHostBuilder(builder =>
            builder.UseSetting("AllowedHosts", "localhost;api.test"));
        var room = await NewRoomAsync();
        var ticket = await IssueTicketAsync(room.Candidate, room.Token);

        await AssertRefusedAsync(factory.Server, "ws://api.test", ticket, AtsApiFactory.SpaOrigin);

        await using var candidate = await JoinAsync(ticket, factory.Server, "https://api.test");
        await candidate.NextAsync<Joined>();
    }

    [Fact]
    public async Task the_hub_should_check_access_again_rather_than_trust_the_ticket()
    {
        var room = await NewRoomAsync();
        var ticket = await IssueTicketAsync(room.Interviewer, room.Token);
        await _factory.DeactivateCompanyUserAsync(room.InterviewerId);

        await using var interviewer = await JoinAsync(ticket);

        Assert.Contains(InterviewErrors.NotFound.Code, (await interviewer.ClosedWithErrorAsync()).Message);
    }

    [Fact]
    public async Task the_hub_should_turn_away_someone_whose_seats_filled_up_after_their_ticket()
    {
        var room = await NewRoomAsync();
        var ticket = await IssueTicketAsync(room.Interviewer, room.Token);
        FillInterviewerSeats(_factory, room.InterviewId, room.TenantId);

        await using var interviewer = await JoinAsync(ticket);

        Assert.Contains(InterviewErrors.RoomFull.Code, (await interviewer.ClosedWithErrorAsync()).Message);
    }

    [Fact]
    public async Task renewing_with_a_new_ticket_should_keep_the_call_going()
    {
        var room = await NewRoomAsync();
        await using var candidate = await JoinAsync(await IssueTicketAsync(room.Candidate, room.Token));

        var renewed = await candidate.Connection.InvokeAsync<bool>(
            nameof(InterviewRoomHub.RenewAccess), await IssueTicketAsync(room.Candidate, room.Token));

        Assert.True(renewed);
    }

    [Fact]
    public async Task renewing_with_someone_elses_ticket_should_not_extend_the_access()
    {
        var room = await NewRoomAsync();
        await using var candidate = await JoinAsync(await IssueTicketAsync(room.Candidate, room.Token));

        var renewed = await candidate.Connection.InvokeAsync<bool>(
            nameof(InterviewRoomHub.RenewAccess), await IssueTicketAsync(room.Interviewer, room.Token));

        Assert.False(renewed);
        Assert.Equal(HubConnectionState.Connected, candidate.Connection.State);
    }

    [Fact]
    public async Task renewing_after_access_was_withdrawn_should_end_the_call()
    {
        var room = await NewRoomAsync();
        await using var interviewer = await JoinAsync(await IssueTicketAsync(room.Interviewer, room.Token));
        var renewal = await IssueTicketAsync(room.Interviewer, room.Token);
        await _factory.DeactivateCompanyUserAsync(room.InterviewerId);

        var invocation = interviewer.Connection.InvokeAsync<bool>(nameof(InterviewRoomHub.RenewAccess), renewal);

        await interviewer.Closed.WaitAsync(WaitLimit);
        // The reply may or may not get out before the connection closes; the close is what counts.
        await Task.WhenAny(invocation);
    }

    [Fact]
    public async Task a_call_whose_access_ran_out_should_be_closed()
    {
        await using var call = await JoinBothAsync(await NewRoomAsync());

        Assert.Single(_factory.Services.GetServices<IHostedService>().OfType<InterviewRoomAccessSweeper>());
        // What the sweep does once the access lifetime passes without a renewal.
        _factory.Services.GetRequiredService<InterviewRoomSeats>()
            .CloseExpired(DateTime.UtcNow + InterviewRoomAccess.AccessLifetime + TimeSpan.FromMinutes(1));

        await call.Candidate.Closed.WaitAsync(WaitLimit);
        await call.Interviewer.Closed.WaitAsync(WaitLimit);
    }

    [Fact]
    public async Task cancelling_during_the_call_should_send_everyone_out_and_say_why()
    {
        var room = await NewRoomAsync();
        await using var call = await JoinBothAsync(room);

        await ChangeAsync(room.Interviewer.PostAsJsonAsync(
            InterviewUrl(room, "cancel"), new { reason = "CandidateRequested" }));

        await AssertSentOutAsync(call.Candidate, InterviewRoomRemoval.Cancelled);
        await AssertSentOutAsync(call.Interviewer, InterviewRoomRemoval.Cancelled);
    }

    [Fact]
    public async Task moving_the_interview_to_another_day_should_send_everyone_out()
    {
        var room = await NewRoomAsync();
        await using var call = await JoinBothAsync(room);

        await ChangeAsync(room.Interviewer.PutAsJsonAsync(
            InterviewUrl(room, "reschedule"),
            new { scheduledAtUtc = DateTime.UtcNow.AddDays(2), durationMinutes = 30 }));

        await AssertSentOutAsync(call.Candidate, InterviewRoomRemoval.Rescheduled);
        await AssertSentOutAsync(call.Interviewer, InterviewRoomRemoval.Rescheduled);
    }

    [Fact]
    public async Task completing_the_interview_should_send_everyone_out()
    {
        var room = await NewRoomAsync(startsAtUtc: DateTime.UtcNow.AddMinutes(-5));
        await using var call = await JoinBothAsync(room);

        await ChangeAsync(room.Interviewer.PostAsync(InterviewUrl(room, "complete"), content: null));

        await AssertSentOutAsync(call.Candidate, InterviewRoomRemoval.Ended);
        await AssertSentOutAsync(call.Interviewer, InterviewRoomRemoval.Ended);
    }

    [Fact]
    public async Task taking_someone_off_the_panel_should_send_only_them_out()
    {
        var room = await NewRoomAsync();
        await using var call = await JoinBothAsync(room);

        await ChangeAsync(room.Interviewer.PutAsJsonAsync(
            InterviewUrl(room, "interviewers"), new { interviewerUserIds = new[] { Guid.NewGuid() } }));

        await AssertSentOutAsync(call.Interviewer, InterviewRoomRemoval.RemovedFromPanel);
        var change = await call.Candidate.NextAsync<RoomParticipants>();
        Assert.Equal([CandidateSeat(call.CandidateSession)], change.Participants);
        Assert.Equal(HubConnectionState.Connected, call.Candidate.Connection.State);
    }

    [Fact]
    public async Task ending_the_call_for_everyone_should_send_everyone_out()
    {
        var room = await NewRoomAsync();
        await using var call = await JoinBothAsync(room);

        await ChangeAsync(room.Interviewer.PostAsync(EndUrl(room.Token), content: null));

        await AssertSentOutAsync(call.Candidate, InterviewRoomRemoval.Ended);
        await AssertSentOutAsync(call.Interviewer, InterviewRoomRemoval.Ended);
    }

    [Fact]
    public async Task a_change_everyone_may_stay_through_should_send_no_one_out()
    {
        var room = await NewRoomAsync();
        await using var call = await JoinBothAsync(room);

        await ChangeAsync(room.Interviewer.PutAsJsonAsync(
            InterviewUrl(room, "interviewers"),
            new { interviewerUserIds = new[] { room.InterviewerId, Guid.NewGuid() } }));

        // One connection gets its messages in order, so a removal would have come before these.
        await call.Candidate.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), call.InterviewerSession, Offer);
        await call.Interviewer.Connection.InvokeAsync(
            nameof(InterviewRoomHub.SendDescription), call.CandidateSession, Answer);
        Assert.Equal(new Relayed(call.CandidateSession, Offer), await call.Interviewer.NextAsync<Relayed>());
        Assert.Equal(new Relayed(call.InterviewerSession, Answer), await call.Candidate.NextAsync<Relayed>());
    }

    [Fact]
    public async Task the_ticket_should_not_reach_the_trace_of_the_handshake()
    {
        var room = await NewRoomAsync();
        var ticket = await IssueTicketAsync(room.Candidate, room.Token);
        var handshake = new TaskCompletionSource<Activity>(TaskCreationOptions.RunContinuationsAsynchronously);
        using var listener = new ActivityListener
        {
            ShouldListenTo = source => source.Name == "Microsoft.AspNetCore",
            Sample = (ref ActivityCreationOptions<ActivityContext> _) => ActivitySamplingResult.AllDataAndRecorded,
            ActivityStopped = activity =>
            {
                if (activity.GetTagItem("url.path") as string == InterviewRoomCallExtensions.HubPath)
                    handshake.TrySetResult(activity);
            }
        };
        ActivitySource.AddActivityListener(listener);

        await using (var candidate = await JoinAsync(ticket))
            await candidate.NextAsync<Joined>();

        var trace = await handshake.Task.WaitAsync(WaitLimit);
        Assert.DoesNotContain(trace.TagObjects, tag => tag.Value?.ToString()?.Contains(ticket) == true);
        Assert.DoesNotContain(ticket, trace.DisplayName);
    }

    // ASP.NET Core's request lines carry the query string, and SignalR's message logs the arguments; both
    // would carry a ticket.
    [Theory]
    [InlineData("Microsoft.AspNetCore.Hosting.Diagnostics")]
    [InlineData("Microsoft.AspNetCore.SignalR")]
    public void the_logs_that_would_carry_a_ticket_should_not_be_written(string category)
    {
        var logger = _factory.Services.GetRequiredService<Serilog.ILogger>()
            .ForContext(Serilog.Core.Constants.SourceContextPropertyName, category);

        Assert.False(logger.IsEnabled(LogEventLevel.Information));
    }

    // A candidate and a one-person panel, in a room that is open now.
    private async Task<Room> NewRoomAsync(DateTime? startsAtUtc = null)
    {
        var tenantId = Guid.NewGuid();
        var (candidate, accountId) = await _factory.CreateCandidateClientAsync();
        var (interviewer, interviewerId) = await _factory.CreateCompanyClientAsync(Roles.HiringManager, tenantId);
        var interview = await ScheduleAsync(
            _factory, tenantId, accountId, [interviewerId], startsAtUtc ?? StartingInFiveMinutes());
        return new Room(
            interview.RoomToken!, interview.Id, tenantId, candidate, interviewer, interviewerId, interview.RoomStayUntilUtc);
    }

    // The names the factory gives its people.
    private static RoomParticipant CandidateSeat(Guid sessionId, bool isConnected = true) =>
        new(sessionId, InterviewRoomRole.Candidate, "Jane Doe", isConnected, IsCameraOn: false, IsSharingScreen: false);

    private static RoomParticipant InterviewerSeat(Guid sessionId) =>
        new(sessionId, InterviewRoomRole.Interviewer, "Selin Kaya", IsConnected: true, IsCameraOn: false, IsSharingScreen: false);

    // Both in, with the candidate's news of the interviewer already read, so each side's next message is new.
    private async Task<Call> JoinBothAsync(Room room)
    {
        var candidate = await JoinAsync(await IssueTicketAsync(room.Candidate, room.Token));
        var candidateSession = (await candidate.NextAsync<Joined>()).SessionId;
        var interviewer = await JoinAsync(await IssueTicketAsync(room.Interviewer, room.Token));
        var interviewerSession = (await interviewer.NextAsync<Joined>()).SessionId;
        await candidate.NextAsync<RoomParticipants>();
        return new Call(candidate, candidateSession, interviewer, interviewerSession);
    }

    // Without a session of someone in the room, they reach nobody.
    private static async Task SendCandidatesAsync(CallClient sender, int count, Guid? toSessionId = null)
    {
        var candidate = new IceCandidate("candidate:1 1 udp 2122260223 203.0.113.7 49152 typ relay", "0", 0, "f00d");
        var messages = Enumerable.Range(0, count).Select(_ => sender.Connection.SendAsync(
            nameof(InterviewRoomHub.SendIceCandidate), toSessionId ?? Guid.NewGuid(), candidate));
        // The ones still on their way when the server hangs up fail.
        await Task.WhenAny(Task.WhenAll(messages));
    }

    private Task<CallClient> JoinAsync(string ticket, Guid? resumeSessionId = null, bool isMovingHere = false) =>
        JoinAsync(ticket, _factory.Server, LocalBaseAddress, resumeSessionId, isMovingHere);

    private static async Task<CallClient> JoinAsync(
        string ticket, TestServer server, string baseAddress, Guid? resumeSessionId = null, bool isMovingHere = false)
    {
        var resume = resumeSessionId is null ? "" : $"&{InterviewRoomHub.ResumeQueryKey}={resumeSessionId}";
        var moveHere = isMovingHere ? $"&{InterviewRoomHub.MoveHereQueryKey}=true" : "";
        var connection = new HubConnectionBuilder()
            .WithUrl(HubUrl(baseAddress, ticket) + resume + moveHere, options =>
            {
                // What the web client does: straight to the WebSocket, with no negotiate request first.
                options.SkipNegotiation = true;
                options.Transports = HttpTransportType.WebSockets;
                options.WebSocketFactory = (context, cancellationToken) =>
                    HandshakeAsync(server, context.Uri, AtsApiFactory.SpaOrigin, cancellationToken);
            })
            .AddJsonProtocol(options =>
                options.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter()))
            .Build();

        var client = new CallClient(connection);
        await connection.StartAsync();
        return client;
    }

    private static string InterviewUrl(Room room, string action) => $"/api/v1/interviews/{room.InterviewId}/{action}";

    private static async Task ChangeAsync(Task<HttpResponseMessage> request)
    {
        using var response = await request;
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    private static async Task AssertSentOutAsync(CallClient client, InterviewRoomRemoval reason)
    {
        Assert.Equal(new Removed(reason), await client.NextAsync<Removed>());
        await client.Closed.WaitAsync(WaitLimit);
    }

    private static string HubUrl(string baseAddress, string ticket) =>
        $"{baseAddress}{InterviewRoomCallExtensions.HubPath}?{InterviewRoomTicketAuthenticationHandler.TicketQueryKey}={ticket}";

    // Each from its own address, so the tests don't use up each other's limit.
    private static async ValueTask<WebSocket> HandshakeAsync(
        TestServer server, Uri uri, string? origin, CancellationToken cancellationToken, string? clientIp = null)
    {
        var client = server.CreateWebSocketClient();
        client.ConfigureRequest = request =>
        {
            if (origin is not null)
                request.Headers.Origin = origin;
            request.Headers[ExternalClientIpStartupFilter.ClientIpHeader] =
                clientIp ?? ExternalClientIpStartupFilter.NextClientIp();
        };
        return await client.ConnectAsync(uri, cancellationToken);
    }

    private static async Task AssertRefusedAsync(
        TestServer server, string webSocketBaseAddress, string ticket, string? origin,
        HttpStatusCode status = HttpStatusCode.Unauthorized, string? clientIp = null)
    {
        var refusal = await Assert.ThrowsAsync<InvalidOperationException>(() => HandshakeAsync(
            server, new Uri(HubUrl(webSocketBaseAddress, ticket)), origin, CancellationToken.None, clientIp).AsTask());
        Assert.Equal($"Incomplete handshake, status code: {(int)status}", refusal.Message);
    }

    private sealed record Room(
        string Token, Guid InterviewId, Guid TenantId, HttpClient Candidate, HttpClient Interviewer, Guid InterviewerId,
        DateTime StayUntilUtc);

    private sealed record Joined(Guid SessionId, RoomParticipants Room, InterviewRoomRelayCredential Relay);

    private sealed record Relayed(Guid FromSessionId, object Message);

    private sealed record Removed(InterviewRoomRemoval Reason);

    private sealed record Call(
        CallClient Candidate, Guid CandidateSession, CallClient Interviewer, Guid InterviewerSession) : IAsyncDisposable
    {
        public async ValueTask DisposeAsync()
        {
            await Candidate.DisposeAsync();
            await Interviewer.DisposeAsync();
        }
    }

    private sealed class CapturingLogger : ILogger<InterviewRoomMessageLimit>
    {
        public ConcurrentQueue<string> Lines { get; } = new();

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception,
            Func<TState, Exception?, string> formatter) => Lines.Enqueue(formatter(state, exception));
    }

    // One browser tab in the call, keeping what it is sent in order.
    private sealed class CallClient : IAsyncDisposable
    {
        private readonly Channel<object> _received = Channel.CreateUnbounded<object>();
        private readonly TaskCompletionSource<Exception?> _closed =
            new(TaskCreationOptions.RunContinuationsAsynchronously);

        public CallClient(HubConnection connection)
        {
            Connection = connection;
            connection.On<Guid, RoomParticipants, InterviewRoomRelayCredential>(
                nameof(IInterviewRoomClient.Joined),
                (sessionId, room, relay) => Receive(new Joined(sessionId, room, relay)));
            connection.On<RoomParticipants>(nameof(IInterviewRoomClient.ParticipantsChanged), room => Receive(room));
            connection.On<Guid, SessionDescription>(
                nameof(IInterviewRoomClient.DescriptionReceived), (from, description) => Receive(new Relayed(from, description)));
            connection.On<Guid, IceCandidate>(
                nameof(IInterviewRoomClient.IceCandidateReceived), (from, candidate) => Receive(new Relayed(from, candidate)));
            connection.On<InterviewRoomRemoval>(nameof(IInterviewRoomClient.Removed), reason => Receive(new Removed(reason)));
            connection.Closed += error =>
            {
                _closed.TrySetResult(error);
                return Task.CompletedTask;
            };
        }

        public HubConnection Connection { get; }

        public Task<Exception?> Closed => _closed.Task;

        public async Task<T> NextAsync<T>()
        {
            using var timeout = new CancellationTokenSource(WaitLimit);
            return Assert.IsType<T>(await _received.Reader.ReadAsync(timeout.Token));
        }

        public async Task<Exception> ClosedWithErrorAsync()
        {
            var error = await Closed.WaitAsync(WaitLimit);
            return Assert.IsAssignableFrom<Exception>(error);
        }

        public ValueTask DisposeAsync() => Connection.DisposeAsync();

        private void Receive(object message) => _received.Writer.TryWrite(message);
    }
}
