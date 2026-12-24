using Ats.IntegrationTests.Shared;
using Ats.Modules.Interviews.Application.Interviews;

namespace Ats.IntegrationTests.Interviews;

// The name the others in the call see.
[Collection("Integration")]
public sealed class InterviewRoomCallerNameTests
{
    private readonly PostgresContainerFixture _fixture;
    private readonly FixedTenant _tenant = new(Guid.NewGuid());

    public InterviewRoomCallerNameTests(PostgresContainerFixture fixture) => _fixture = fixture;

    [Theory]
    [InlineData("Selin", "Kaya", "Selin Kaya")]
    [InlineData("Selin", "", "Selin")]
    [InlineData("", " ", "")]
    public async Task should_be_the_first_and_last_name_of_the_account(string firstName, string lastName, string expected)
    {
        Assert.Equal(expected, await NameOfAsync(InterviewRoomSetup.Candidate(Guid.NewGuid()), firstName, lastName));
        Assert.Equal(
            expected,
            await NameOfAsync(InterviewRoomSetup.CompanyUser(Guid.NewGuid(), _tenant.TenantId), firstName, lastName));
    }

    [Fact]
    public async Task should_be_cut_short_when_it_is_too_long()
    {
        var name = await NameOfAsync(
            InterviewRoomSetup.CompanyUser(Guid.NewGuid(), _tenant.TenantId), new string('a', 100_000), "Kaya");

        Assert.Equal(InterviewRoomAccessLoader.MaxNameLength, name.Length);
    }

    private async Task<string> NameOfAsync(InterviewRoomCaller caller, string firstName, string lastName)
    {
        await using var db = InterviewRoomSetup.NewDb(_fixture, _tenant);
        var (interview, applications) = await InterviewRoomSetup.SeedAsync(db, DateTime.UtcNow.AddMinutes(5));
        var loader = InterviewRoomSetup.NewLoader(
            db, applications, caller, firstName: firstName, lastName: lastName);

        var facts = await loader.LoadAsync(interview.RoomToken!, caller, CancellationToken.None);

        return facts!.CallerName;
    }
}
