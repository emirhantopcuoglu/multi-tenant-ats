using Ats.Modules.CandidateAccounts.Domain;
using Ats.Shared.Kernel;

namespace Ats.UnitTests.CandidateAccounts;

public class CandidateResumeEntryTests
{
    private static readonly DateOnly Today = new(2026, 12, 4);
    private static readonly DateOnly ThisMonth = new(2026, 12, 1);

    private static CandidateAccount CreateAccount() =>
        CandidateAccount.Register("jane@example.com", "hashed-password", "Jane", "Doe", SupportedLanguages.Default);

    private static EducationDetails Bachelor(string? department = "Bilgisayar Mühendisliği") =>
        new(EducationLevel.Bachelor, "Ege Üniversitesi", department, new DateOnly(2015, 9, 1), new DateOnly(2019, 6, 1));

    private static ExperienceDetails Job(DateOnly startedOn, DateOnly? endedOn) =>
        new("Kumsal Lojistik", "Backend Developer", startedOn, endedOn);

    [Theory]
    [InlineData("Yapı Kredi A.Ş.")]
    [InlineData("AT&T")]
    [InlineData("C# ile .NET (ileri)")]
    [InlineData("Microsoft Certified: Azure Developer")]
    [InlineData("O’Reilly / Safari")]
    public void Text_should_accept_the_punctuation_real_names_use(string value)
    {
        Assert.Equal(value, ResumeEntryRules.Text(value, ResumeEntryRules.MaxTextLength, "Name"));
    }

    [Fact]
    public void Text_should_trim_and_collapse_spaces()
    {
        Assert.Equal("Ege Üniversitesi", ResumeEntryRules.Text("  Ege \t  Üniversitesi ", 150, "School"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    [InlineData("A")]
    [InlineData("1234")]
    [InlineData("<b>Acme</b>")]
    [InlineData("Acme; DROP")]
    [InlineData("Acme 😀")]
    public void Text_should_reject_what_is_not_a_name(string? value)
    {
        Assert.Throws<ArgumentException>(() => ResumeEntryRules.Text(value, ResumeEntryRules.MaxTextLength, "Name"));
    }

    [Fact]
    public void Text_should_reject_a_value_over_the_maximum()
    {
        Assert.Throws<ArgumentException>(() => ResumeEntryRules.Text(new string('a', 101), 100, "Name"));
    }

    [Fact]
    public void Month_should_move_any_day_to_the_first_of_the_month()
    {
        Assert.Equal(new DateOnly(2020, 3, 1), ResumeEntryRules.Month(new DateOnly(2020, 3, 17), Today, "Date"));
    }

    [Fact]
    public void Month_should_accept_the_current_month_but_not_the_next()
    {
        Assert.Equal(ThisMonth, ResumeEntryRules.Month(ThisMonth, Today, "Date"));
        Assert.Throws<ArgumentException>(() => ResumeEntryRules.Month(ThisMonth.AddMonths(1), Today, "Date"));
    }

    [Fact]
    public void Month_should_reject_a_date_more_than_seventy_years_back()
    {
        var limit = ThisMonth.AddYears(-ResumeEntryRules.MaxYearsBack);

        Assert.Equal(limit, ResumeEntryRules.Month(limit, Today, "Date"));
        Assert.Throws<ArgumentException>(() => ResumeEntryRules.Month(limit.AddMonths(-1), Today, "Date"));
    }

    [Fact]
    public void Period_should_reject_an_end_before_the_start_but_allow_the_same_month()
    {
        var start = new DateOnly(2020, 5, 1);

        Assert.Equal((start, start), ResumeEntryRules.Period(start, start, Today));
        Assert.Throws<ArgumentException>(() => ResumeEntryRules.Period(start, start.AddMonths(-1), Today));
    }

    [Fact]
    public void AddEducation_should_drop_the_department_for_high_school()
    {
        var account = CreateAccount();

        var education = account.AddEducation(
            new EducationDetails(EducationLevel.HighSchool, "Karşıyaka Lisesi", "Fen", new DateOnly(2011, 9, 1), null),
            Today);

        Assert.Null(education.Department);
    }

    [Fact]
    public void AddEducation_should_require_a_department_above_high_school()
    {
        var account = CreateAccount();

        Assert.Throws<ArgumentException>(() => account.AddEducation(Bachelor(department: null), Today));
        Assert.Empty(account.Educations);
    }

    [Fact]
    public void AddEducation_should_reject_an_unknown_level()
    {
        var account = CreateAccount();

        Assert.Throws<ArgumentException>(() => account.AddEducation(Bachelor() with { Level = (EducationLevel)99 }, Today));
    }

    [Fact]
    public void AddEducation_should_stop_at_the_limit()
    {
        var account = CreateAccount();
        for (var i = 0; i < CandidateAccount.MaxEducations; i++)
            account.AddEducation(Bachelor(), Today);

        Assert.Throws<InvalidOperationException>(() => account.AddEducation(Bachelor(), Today));
        Assert.Equal(CandidateAccount.MaxEducations, account.Educations.Count);
    }

    [Fact]
    public void ChangeExperience_should_leave_the_entry_as_it_was_when_the_change_is_rejected()
    {
        var account = CreateAccount();
        var experience = account.AddExperience(Job(new DateOnly(2021, 1, 1), null), Today);

        Assert.Throws<ArgumentException>(() => account.ChangeExperience(
            experience.Id, new ExperienceDetails("Dortyol", "", new DateOnly(2020, 1, 1), null), Today));

        Assert.Equal("Kumsal Lojistik", experience.Company);
        Assert.Equal(new DateOnly(2021, 1, 1), experience.StartedOn);
    }

    [Fact]
    public void Change_and_remove_should_return_false_for_an_unknown_entry()
    {
        var account = CreateAccount();
        account.AddExperience(Job(new DateOnly(2021, 1, 1), null), Today);

        Assert.False(account.ChangeExperience(Guid.NewGuid(), Job(new DateOnly(2021, 1, 1), null), Today));
        Assert.False(account.RemoveExperience(Guid.NewGuid()));
        Assert.Single(account.Experiences);
    }

    [Fact]
    public void RemoveCertificate_should_remove_only_that_entry()
    {
        var account = CreateAccount();
        var kept = account.AddCertificate(new CertificateDetails("Scrum Master", "Scrum.org", new DateOnly(2022, 4, 1)), Today);
        var removed = account.AddCertificate(new CertificateDetails("AWS Cloud", "Amazon", new DateOnly(2023, 2, 1)), Today);

        Assert.True(account.RemoveCertificate(removed.Id));

        Assert.Equal([kept.Id], account.Certificates.Select(c => c.Id));
    }
}
