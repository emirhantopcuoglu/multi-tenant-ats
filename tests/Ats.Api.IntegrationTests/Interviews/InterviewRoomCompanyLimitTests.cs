using System.Net;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Modules.Tenants.Domain;
using Ats.Shared.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using static Ats.Api.IntegrationTests.Interviews.InterviewRoomApiSetup;

namespace Ats.Api.IntegrationTests.Interviews;

[Collection(ApiTestCollection.Name)]
public sealed class InterviewRoomCompanyLimitTests
{
    private const string AnyOtherPage = "/api/v1/jobs";

    private readonly AtsApiFactory _factory;

    public InterviewRoomCompanyLimitTests(AtsApiFactory factory) => _factory = factory;

    [Fact]
    public async Task colleagues_using_up_the_company_limit_should_not_keep_an_interviewer_out_of_the_call()
    {
        var tenantId = Guid.NewGuid();
        var (_, accountId) = await _factory.CreateCandidateClientAsync();
        var (interviewer, interviewerId) = await _factory.CreateCompanyClientAsync(Roles.HiringManager, tenantId);
        var (colleague, _) = await _factory.CreateCompanyClientAsync(Roles.Recruiter, tenantId);
        var roomToken = (await ScheduleAsync(
            _factory, tenantId, accountId, [interviewerId], StartingInFiveMinutes())).RoomToken!;

        var companyLimit = _factory.Services.GetRequiredService<IConfiguration>()
            .GetSection(RateLimitingOptions.SectionName).Get<RateLimitingOptions>()!.PerTenantPermitLimit;

        for (var i = 0; i < companyLimit; i++)
            await StatusOfAsync(colleague, HttpMethod.Get, AnyOtherPage);

        Assert.Equal(HttpStatusCode.TooManyRequests, await StatusOfAsync(interviewer, HttpMethod.Get, AnyOtherPage));
        // What the browser asks for between opening the link and being in the call.
        Assert.NotEqual(
            HttpStatusCode.TooManyRequests, await StatusOfAsync(interviewer, HttpMethod.Get, "/api/v1/auth/me"));
        Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(interviewer, HttpMethod.Get, RoomUrl(roomToken)));
        Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(interviewer, HttpMethod.Post, NetworkCheckUrl(roomToken)));
        Assert.Equal(HttpStatusCode.OK, await StatusOfAsync(interviewer, HttpMethod.Post, TicketUrl(roomToken)));
    }

    [Fact]
    public async Task the_room_should_still_count_against_a_persons_own_limit()
    {
        const int limit = 3;
        await using var host = _factory.WithWebHostBuilder(
            builder => builder.UseSetting("RateLimiting:PerUserPermitLimit", limit.ToString()));
        var (signedIn, _) = await _factory.CreateCompanyClientAsync(Roles.HiringManager, Guid.NewGuid());
        var client = host.CreateClient();
        client.DefaultRequestHeaders.Authorization = signedIn.DefaultRequestHeaders.Authorization;

        for (var i = 0; i < limit; i++)
            Assert.Equal(HttpStatusCode.NotFound, await StatusOfAsync(client, HttpMethod.Get, RoomUrl("unknown")));

        Assert.Equal(
            HttpStatusCode.TooManyRequests, await StatusOfAsync(client, HttpMethod.Get, RoomUrl("unknown")));
    }

    private static string RoomUrl(string roomToken) => $"/api/v1/interview-room/{roomToken}";

    private static string NetworkCheckUrl(string roomToken) => $"{RoomUrl(roomToken)}/network-check";

    private static async Task<HttpStatusCode> StatusOfAsync(HttpClient client, HttpMethod method, string url)
    {
        using var response = await client.SendAsync(new HttpRequestMessage(method, url));
        return response.StatusCode;
    }
}
