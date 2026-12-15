using Ats.Shared.Kernel;

namespace Ats.UnitTests.Shared;

public sealed class CoverLetterRulesTests
{
    private const string Letter = "Beş yıldır lojistik yazılımları geliştiriyorum ve bu ekibe katkı vermek isterim.";

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  \n ")]
    public void a_blank_letter_should_mean_no_letter(string? coverLetter)
    {
        Assert.Null(CoverLetterRules.Normalize(coverLetter));
    }

    [Fact]
    public void the_letter_should_be_trimmed()
    {
        Assert.Equal(Letter, CoverLetterRules.Normalize($"  {Letter}\n\n"));
    }

    [Fact]
    public void a_plain_letter_with_line_breaks_should_pass()
    {
        Assert.Null(CoverLetterRules.FindProblem($"Merhaba,\n\n{Letter}\n\tSaygılarımla"));
    }

    [Fact]
    public void a_letter_under_the_minimum_should_fail()
    {
        var shortLetter = new string('a', CoverLetterRules.MinLength - 1);

        Assert.Contains("at least", CoverLetterRules.FindProblem(shortLetter));
    }

    [Fact]
    public void a_letter_over_the_maximum_should_fail()
    {
        var longLetter = new string('a', CoverLetterRules.MaxLength + 1);

        Assert.Contains("at most", CoverLetterRules.FindProblem(longLetter));
    }

    [Fact]
    public void a_letter_of_mostly_digits_and_symbols_should_fail()
    {
        var digits = "0532 123 45 67 !!! ### 2024-2026 ... 111 222 333 444 555 abc";

        Assert.Contains("letters", CoverLetterRules.FindProblem(digits));
    }

    [Theory]
    [InlineData("\u202E")] // right-to-left override
    [InlineData("\u200B")] // zero-width space
    [InlineData("\u0007")] // bell
    public void a_hidden_character_should_fail(string hidden)
    {
        Assert.Contains("hidden", CoverLetterRules.FindProblem(Letter + hidden));
    }
}
