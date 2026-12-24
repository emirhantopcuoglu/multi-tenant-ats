using Ats.IntegrationTests.Applications;
using Ats.IntegrationTests.Shared;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Modules.Interviews.Infrastructure;
using Ats.Shared.Contracts.Applications;
using Ats.Shared.Contracts.CandidateAccounts;
using Ats.Shared.Contracts.Tenants;

namespace Ats.IntegrationTests.Interviews;

// Shared by the room handler tests.
internal static class InterviewRoomSetup
{
    public static InterviewRoomCaller Candidate(Guid accountId) =>
        new(InterviewRoomRole.Candidate, accountId, TenantId: null);

    public static InterviewRoomCaller CompanyUser(Guid userId, Guid? tenantId) =>
        new(InterviewRoomRole.Interviewer, userId, tenantId);

    public static async Task<(Interview Interview, FakeApplicationDirectory Applications)> SeedAsync(
        InterviewsDbContext db,
        DateTime scheduledAtUtc,
        Guid? candidateAccountId = null,
        IReadOnlyCollection<Guid>? interviewerUserIds = null)
    {
        var applicationId = Guid.NewGuid();
        // Booked a day earlier, so the minimum lead time allows an interview minutes away.
        var interview = Interview.Schedule(
            applicationId, InterviewType.Technical, scheduledAtUtc, 30,
            interviewerUserIds ?? [Guid.NewGuid()], nowUtc: scheduledAtUtc.AddDays(-1));

        db.Interviews.Add(interview);
        await db.SaveChangesAsync();

        var application = new ApplicationForScheduling(
            applicationId, IsActive: true, Guid.NewGuid(), "Staff Engineer",
            Guid.NewGuid(), candidateAccountId, "candidate@acme.test", "Cand");

        return (interview, new FakeApplicationDirectory(application));
    }

    // The fakes know only the caller's own account, active or not.
    public static InterviewRoomAccessLoader NewLoader(
        InterviewsDbContext db, FakeApplicationDirectory applications, InterviewRoomCaller caller,
        bool isCallerActive = true, string firstName = "Selin", string lastName = "Kaya")
    {
        var candidateAccounts = new StubCandidateAccountReader(new CandidateAccountSummary(
            caller.UserId, "candidate@acme.test", firstName, lastName, IsEmailVerified: true, isCallerActive,
            CvFileKey: null, CvFileName: null));
        var tenants = new FakeTenantDirectory(null);
        if (isCallerActive)
            tenants.ActiveUsers.Add(new ActiveTenantUser(caller.UserId, firstName, lastName));

        return new InterviewRoomAccessLoader(db, applications, candidateAccounts, tenants);
    }

    public static InterviewsDbContext NewDb(PostgresContainerFixture fixture, FixedTenant tenant) =>
        new(PostgresContainerFixture.BuildInterviewsOptions(fixture.ConnectionString, tenant), tenant);
}
