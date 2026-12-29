using Ats.Modules.CandidateAccounts.Domain;
using Ats.Shared.Kernel;

namespace Ats.UnitTests.CandidateAccounts;

public class CandidateAccountProfileTests
{
    private const string PasswordHash = "hashed-password";

    private static CandidateAccount CreateAccount() =>
        CandidateAccount.Register("jane@example.com", PasswordHash, "Jane", "Doe", SupportedLanguages.Default);

    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow);

    [Fact]
    public void UpdateProfile_should_trim_and_replace_the_names()
    {
        var account = CreateAccount();

        account.UpdateProfile("  Janet  ", "  Roe  ", null, null, null, null);

        Assert.Equal("Janet", account.FirstName);
        Assert.Equal("Roe", account.LastName);
    }

    [Fact]
    public void UpdateProfile_should_leave_the_email_untouched()
    {
        var account = CreateAccount();

        account.UpdateProfile("Janet", "Roe", null, null, null, null);

        Assert.Equal("jane@example.com", account.Email);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void UpdateProfile_should_reject_a_missing_first_name(string? firstName)
    {
        var account = CreateAccount();

        Assert.Throws<ArgumentException>(
            () => account.UpdateProfile(firstName!, "Doe", null, null, null, null));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void UpdateProfile_should_reject_a_missing_last_name(string? lastName)
    {
        var account = CreateAccount();

        Assert.Throws<ArgumentException>(
            () => account.UpdateProfile("Jane", lastName!, null, null, null, null));
    }

    [Fact]
    public void UpdateProfile_should_store_the_optional_fields()
    {
        var account = CreateAccount();
        var birthDate = Today.AddYears(-30);

        account.UpdateProfile("Jane", "Doe", "+905321234567", "Türkiye", "İstanbul", birthDate);

        Assert.Equal("+905321234567", account.PhoneNumber);
        Assert.Equal("Türkiye", account.Country);
        Assert.Equal("İstanbul", account.City);
        Assert.Equal(birthDate, account.BirthDate);
    }

    [Fact]
    public void UpdateProfile_should_allow_clearing_the_optional_fields()
    {
        var account = CreateAccount();
        account.UpdateProfile("Jane", "Doe", "+905321234567", "Türkiye", "İstanbul", Today.AddYears(-30));

        account.UpdateProfile("Jane", "Doe", null, null, null, null);

        Assert.Null(account.PhoneNumber);
        Assert.Null(account.Country);
        Assert.Null(account.City);
        Assert.Null(account.BirthDate);
    }

    [Theory]
    [InlineData("+90 (532) 123-45-67", "+905321234567")]
    [InlineData("0532 123 45 67", "05321234567")]
    public void UpdateProfile_should_normalize_phone_formatting_to_digits(string input, string expected)
    {
        var account = CreateAccount();

        account.UpdateProfile("Jane", "Doe", input, null, null, null);

        Assert.Equal(expected, account.PhoneNumber);
    }

    [Theory]
    [InlineData("not-a-phone")]
    [InlineData("123456")] // below the 7-digit minimum
    [InlineData("+1234567890123456")] // above the E.164 15-digit maximum
    public void UpdateProfile_should_reject_an_invalid_phone_number(string phoneNumber)
    {
        var account = CreateAccount();

        Assert.Throws<ArgumentException>(
            () => account.UpdateProfile("Jane", "Doe", phoneNumber, null, null, null));
    }

    [Fact]
    public void UpdateProfile_should_treat_a_whitespace_phone_as_not_provided()
    {
        var account = CreateAccount();

        account.UpdateProfile("Jane", "Doe", "   ", null, null, null);

        Assert.Null(account.PhoneNumber);
    }

    [Fact]
    public void UpdateProfile_should_reject_a_city_without_a_country()
    {
        var account = CreateAccount();

        Assert.Throws<ArgumentException>(
            () => account.UpdateProfile("Jane", "Doe", null, null, "İstanbul", null));
    }

    [Fact]
    public void UpdateProfile_should_reject_a_country_without_a_city()
    {
        var account = CreateAccount();

        Assert.Throws<ArgumentException>(
            () => account.UpdateProfile("Jane", "Doe", null, "Türkiye", null, null));
    }

    [Fact]
    public void UpdateProfile_should_reject_a_birth_date_in_the_future()
    {
        var account = CreateAccount();

        Assert.Throws<ArgumentException>(
            () => account.UpdateProfile("Jane", "Doe", null, null, null, Today.AddDays(1)));
    }

    [Fact]
    public void UpdateProfile_should_reject_a_candidate_younger_than_the_minimum_age()
    {
        var account = CreateAccount();
        var tooYoung = Today.AddYears(-CandidateAccount.MinimumAgeYears).AddDays(1);

        Assert.Throws<ArgumentException>(
            () => account.UpdateProfile("Jane", "Doe", null, null, null, tooYoung));
    }

    [Fact]
    public void UpdateProfile_should_accept_a_candidate_exactly_at_the_minimum_age()
    {
        var account = CreateAccount();
        var exactlyMinimumAge = Today.AddYears(-CandidateAccount.MinimumAgeYears);

        account.UpdateProfile("Jane", "Doe", null, null, null, exactlyMinimumAge);

        Assert.Equal(exactlyMinimumAge, account.BirthDate);
    }

    [Fact]
    public void UpdateProfile_should_reject_a_birth_date_older_than_the_maximum_age()
    {
        var account = CreateAccount();
        var tooOld = Today.AddYears(-CandidateAccount.MaximumAgeYears).AddDays(-1);

        Assert.Throws<ArgumentException>(
            () => account.UpdateProfile("Jane", "Doe", null, null, null, tooOld));
    }

    [Fact]
    public void Register_should_start_with_an_empty_profile()
    {
        var account = CreateAccount();

        Assert.Null(account.PhoneNumber);
        Assert.Null(account.Country);
        Assert.Null(account.City);
        Assert.Null(account.BirthDate);
    }

    [Fact]
    public void SetMilitaryStatus_should_store_and_clear_the_status()
    {
        var account = CreateAccount();

        account.SetMilitaryStatus(MilitaryStatus.Postponed);
        Assert.Equal(MilitaryStatus.Postponed, account.MilitaryStatus);

        account.SetMilitaryStatus(null);
        Assert.Null(account.MilitaryStatus);
    }

    [Fact]
    public void SetMilitaryStatus_should_reject_an_undefined_value()
    {
        var account = CreateAccount();

        Assert.Throws<ArgumentException>(() => account.SetMilitaryStatus((MilitaryStatus)99));
    }

    [Fact]
    public void ReplaceDrivingLicenses_should_drop_duplicates_and_keep_the_official_order()
    {
        var account = CreateAccount();

        account.ReplaceDrivingLicenses([DrivingLicenseClass.C, DrivingLicenseClass.A2, DrivingLicenseClass.B, DrivingLicenseClass.C]);

        Assert.Equal([DrivingLicenseClass.A2, DrivingLicenseClass.B, DrivingLicenseClass.C], account.DrivingLicenses);
    }

    [Fact]
    public void ReplaceDrivingLicenses_should_reject_an_undefined_class_and_keep_the_old_list()
    {
        var account = CreateAccount();
        account.ReplaceDrivingLicenses([DrivingLicenseClass.B]);

        Assert.Throws<ArgumentException>(
            () => account.ReplaceDrivingLicenses([DrivingLicenseClass.A, (DrivingLicenseClass)99]));
        Assert.Equal([DrivingLicenseClass.B], account.DrivingLicenses);
    }

    private const string Letter = "Beş yıldır lojistik yazılımları geliştiriyorum ve bu ekibe katkı vermek isterim.";

    [Fact]
    public void SetCoverLetter_should_store_it_trimmed_and_clear_it_when_blank()
    {
        var account = CreateAccount();

        account.SetCoverLetter($"  {Letter}  ");
        Assert.Equal(Letter, account.CoverLetter);

        account.SetCoverLetter("   ");
        Assert.Null(account.CoverLetter);
    }

    [Fact]
    public void SetCoverLetter_should_reject_a_letter_that_breaks_the_rules_and_keep_the_old_one()
    {
        var account = CreateAccount();
        account.SetCoverLetter(Letter);

        Assert.Throws<ArgumentException>(() => account.SetCoverLetter("Too short."));
        Assert.Equal(Letter, account.CoverLetter);
    }
}
