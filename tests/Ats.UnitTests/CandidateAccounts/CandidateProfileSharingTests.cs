using Ats.Modules.CandidateAccounts.Domain;
using Ats.Shared.Kernel;

namespace Ats.UnitTests.CandidateAccounts;

public class CandidateProfileSharingTests
{
    private static CandidateAccount CreateAccount(DateOnly? birthDate = null)
    {
        var account = CandidateAccount.Register(
            "jane@example.com", "hashed-password", "Jane", "Doe", SupportedLanguages.Default);
        account.UpdateProfile("Jane", "Doe", null, null, null, birthDate);
        return account;
    }

    [Fact]
    public void AgeOn_should_count_a_year_only_once_the_birthday_has_come()
    {
        var account = CreateAccount(new DateOnly(1995, 6, 15));

        Assert.Equal(30, account.AgeOn(new DateOnly(2026, 6, 14)));
        Assert.Equal(31, account.AgeOn(new DateOnly(2026, 6, 15)));
    }

    [Fact]
    public void AgeOn_should_be_null_without_a_birth_date()
    {
        Assert.Null(CreateAccount().AgeOn(new DateOnly(2026, 6, 15)));
    }

    [Fact]
    public void SharesProfile_should_hold_while_frozen_and_end_with_a_deletion_request()
    {
        var account = CreateAccount();
        Assert.True(account.SharesProfile);

        account.Freeze();
        Assert.True(account.SharesProfile);

        account.RequestDeletion(DateTime.UtcNow);
        Assert.False(account.SharesProfile);
    }
}
