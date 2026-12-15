using System.Text.RegularExpressions;

namespace Ats.Modules.CandidateAccounts.Domain;

// Format rules shared by education, experience and certificate entries. The web form checks the same.
public static class ResumeEntryRules
{
    public const int MinTextLength = 2;
    public const int MaxTextLength = 100;
    public const int MaxSchoolLength = 150;

    // A whole working life, while still catching a mistyped year.
    public const int MaxYearsBack = 70;

    // Letters, digits, spaces and the punctuation real names use: "Yapı Kredi A.Ş.", "AT&T", "C#",
    // "Microsoft Certified: Azure". ’ too, since phone keyboards turn ' into it.
    private static readonly Regex AllowedCharacters = new(@"^[\p{L}\p{M}\p{Nd} .,'’&()/+#:-]+$");
    private static readonly Regex Whitespace = new(@"\s+");

    // Trimmed, with inner runs of spaces collapsed to one.
    public static string Text(string? value, int maxLength, string field)
    {
        var text = Whitespace.Replace(value ?? "", " ").Trim();

        if (text.Length == 0)
            throw new ArgumentException($"{field} is required.", nameof(value));
        if (text.Length < MinTextLength || text.Length > maxLength)
            throw new ArgumentException($"{field} must be {MinTextLength} to {maxLength} characters.", nameof(value));
        if (!AllowedCharacters.IsMatch(text))
            throw new ArgumentException(
                $"{field} can only contain letters, digits, spaces and . , ' & ( ) / + # : -", nameof(value));
        if (!text.Any(char.IsLetter))
            throw new ArgumentException($"{field} must contain a letter.", nameof(value));

        return text;
    }

    // Entries have month precision, so any day becomes the first of its month.
    public static DateOnly Month(DateOnly value, DateOnly today, string field)
    {
        var month = FirstOfMonth(value);
        var currentMonth = FirstOfMonth(today);

        if (month > currentMonth)
            throw new ArgumentException($"{field} cannot be in the future.", nameof(value));
        if (month < currentMonth.AddYears(-MaxYearsBack))
            throw new ArgumentException($"{field} cannot be more than {MaxYearsBack} years ago.", nameof(value));

        return month;
    }

    // A null end means the entry is still going on.
    public static (DateOnly StartedOn, DateOnly? EndedOn) Period(DateOnly startedOn, DateOnly? endedOn, DateOnly today)
    {
        var start = Month(startedOn, today, "Start date");
        if (endedOn is not { } end)
            return (start, null);

        var finish = Month(end, today, "End date");
        if (finish < start)
            throw new ArgumentException("End date cannot be before the start date.", nameof(endedOn));

        return (start, finish);
    }

    private static DateOnly FirstOfMonth(DateOnly date) => new(date.Year, date.Month, 1);
}
