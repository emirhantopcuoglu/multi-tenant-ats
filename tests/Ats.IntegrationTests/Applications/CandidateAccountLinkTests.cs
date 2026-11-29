using System.Text;
using Ats.IntegrationTests.Shared;
using Ats.Modules.Applications.Application.Applications;
using Ats.Modules.Applications.Domain;
using Ats.Modules.Applications.Infrastructure;
using Ats.Shared.Contracts.CandidateAccounts;
using Ats.Shared.Contracts.Jobs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Ats.IntegrationTests.Applications;

// A company's candidate row belongs to one account. An email can move to another account after a change,
// so the email must never decide which row an application joins.
[Collection("Integration")]
public sealed class CandidateAccountLinkTests
{
    private const string SharedEmail = "deniz.aksoy@example.test";

    private readonly PostgresContainerFixture _fixture;

    public CandidateAccountLinkTests(PostgresContainerFixture fixture) => _fixture = fixture;

    [Fact]
    public async Task another_account_with_a_previously_used_email_should_get_its_own_candidate_row()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var earlierRowId = await SeedCandidateAsync(tenant, Guid.NewGuid(), SharedEmail, "Deniz", "Aksoy");
        var newcomer = Account(SharedEmail, "Ece", "Tan");

        var applicationId = await SubmitAsync(tenant, newcomer);

        var application = await ReadApplicationAsync(tenant, applicationId);
        Assert.NotEqual(earlierRowId, application.CandidateId);
        var earlierRow = await ReadCandidateAsync(tenant, earlierRowId);
        Assert.Equal("Deniz", earlierRow.FirstName);
    }

    [Fact]
    public async Task a_returning_candidate_should_keep_their_row_with_the_accounts_current_email_and_name()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var account = Account("mert.yildiz@example.test", "Mert", "Yıldız");
        var rowId = await SeedCandidateAsync(tenant, account.Id, "mert.old@example.test", "Mert", "Yildiz");

        var applicationId = await SubmitAsync(tenant, account);

        var application = await ReadApplicationAsync(tenant, applicationId);
        Assert.Equal(rowId, application.CandidateId);
        var row = await ReadCandidateAsync(tenant, rowId);
        Assert.Equal("mert.yildiz@example.test", row.Email);
        Assert.Equal("Yıldız", row.LastName);
    }

    [Fact]
    public async Task an_erased_row_should_not_take_the_candidates_next_application()
    {
        var tenant = new FixedTenant(Guid.NewGuid());
        var account = Account("zeynep.arslan@example.test", "Zeynep", "Arslan");
        var erasedRowId = await SeedCandidateAsync(tenant, account.Id, account.Email, "Zeynep", "Arslan");
        await EraseCandidateAsync(tenant, erasedRowId);

        var applicationId = await SubmitAsync(tenant, account);

        var application = await ReadApplicationAsync(tenant, applicationId);
        Assert.NotEqual(erasedRowId, application.CandidateId);
        Assert.Equal(Candidate.AnonymizedFirstName, (await ReadCandidateAsync(tenant, erasedRowId)).FirstName);
    }

    [Fact]
    public async Task an_email_change_should_reach_the_candidates_rows_in_every_company_and_no_one_elses()
    {
        var accountId = Guid.NewGuid();
        var firstTenant = new FixedTenant(Guid.NewGuid());
        var secondTenant = new FixedTenant(Guid.NewGuid());
        var firstRowId = await SeedCandidateAsync(firstTenant, accountId, SharedEmail, "Deniz", "Aksoy");
        var secondRowId = await SeedCandidateAsync(secondTenant, accountId, SharedEmail, "Deniz", "Aksoy");
        var otherRowId = await SeedCandidateAsync(firstTenant, Guid.NewGuid(), "ece.tan@example.test", "Ece", "Tan");

        await using (var db = NewDb(new FixedTenant(null)))
            await new ApplicationCandidateEmailUpdater(db).UpdateEmailAsync(accountId, " Deniz.New@Example.test ");

        Assert.Equal("deniz.new@example.test", (await ReadCandidateAsync(firstTenant, firstRowId)).Email);
        Assert.Equal("deniz.new@example.test", (await ReadCandidateAsync(secondTenant, secondRowId)).Email);
        Assert.Equal("ece.tan@example.test", (await ReadCandidateAsync(firstTenant, otherRowId)).Email);
    }

    private static CandidateAccountSummary Account(string email, string firstName, string lastName) =>
        new(Guid.NewGuid(), email, firstName, lastName, IsEmailVerified: true, IsActive: true,
            CvFileKey: null, CvFileName: null);

    private async Task<Guid> SubmitAsync(FixedTenant tenant, CandidateAccountSummary account)
    {
        var job = new PublishedJob(Guid.NewGuid(), "Backend Developer", $"backend-{Guid.NewGuid():N}");

        await using var db = NewDb(tenant);
        var handler = new SubmitApplicationHandler(
            db,
            new StubPublishedJobDirectory(job),
            new StubCandidateAccountReader(account),
            new RecordingFileStorage(),
            tenant,
            new CapturingPublisher(),
            new InMemoryActivityLog([]),
            NullLogger<SubmitApplicationHandler>.Instance);

        var content = new MemoryStream(Encoding.UTF8.GetBytes("%PDF-1.4 pretend cv"));
        var result = await handler.Handle(
            new SubmitApplicationCommand(
                job.Slug, account.Id, null, null, null,
                new CvUpload(content, content.Length, "application/pdf", "cv.pdf")),
            CancellationToken.None);

        Assert.True(result.IsSuccess);
        return result.Value;
    }

    private async Task<Guid> SeedCandidateAsync(
        FixedTenant tenant, Guid accountId, string email, string firstName, string lastName)
    {
        await using var db = NewDb(tenant);
        var candidate = Candidate.Create(email, firstName, lastName, candidateAccountId: accountId);
        db.Candidates.Add(candidate);
        await db.SaveChangesAsync();
        return candidate.Id;
    }

    private async Task EraseCandidateAsync(FixedTenant tenant, Guid candidateId)
    {
        await using var db = NewDb(tenant);
        var candidate = await db.Candidates.SingleAsync(c => c.Id == candidateId);
        candidate.Erase();
        await db.SaveChangesAsync();
    }

    private async Task<Candidate> ReadCandidateAsync(FixedTenant tenant, Guid candidateId)
    {
        await using var db = NewDb(tenant);
        return await db.Candidates.AsNoTracking().SingleAsync(c => c.Id == candidateId);
    }

    private async Task<Application> ReadApplicationAsync(FixedTenant tenant, Guid applicationId)
    {
        await using var db = NewDb(tenant);
        return await db.Applications.AsNoTracking().SingleAsync(a => a.Id == applicationId);
    }

    private ApplicationsDbContext NewDb(FixedTenant tenant) =>
        new(PostgresContainerFixture.BuildApplicationsOptions(_fixture.ConnectionString, tenant), tenant);
}
