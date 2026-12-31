using System.Globalization;
using System.Text;

namespace Ats.Shared.Kernel;

// One rule set for the cover letter on the candidate profile and on an application. The web form
// mirrors it in coverLetter.ts.
public static class CoverLetterRules
{
    public const int MinLength = 50;

    public const int MaxLength = 1000;

    // Half the minimum, so a letter can't be mostly digits or symbols.
    public const int MinLetters = 25;

    // Blank means no letter. Trimmed, so stray spaces don't count towards the length. Browsers send a line
    // break in a multipart form as \r\n, which would count twice.
    public static string? Normalize(string? coverLetter) =>
        string.IsNullOrWhiteSpace(coverLetter) ? null : coverLetter.Trim().Replace("\r\n", "\n");

    // Expects a normalized letter. Null when it is acceptable, otherwise the reason it isn't.
    public static string? FindProblem(string coverLetter)
    {
        if (coverLetter.Length < MinLength)
            return $"Cover letter must be at least {MinLength} characters.";
        if (coverLetter.Length > MaxLength)
            return $"Cover letter must be at most {MaxLength} characters.";
        if (coverLetter.EnumerateRunes().Count(Rune.IsLetter) < MinLetters)
            return $"Cover letter must contain at least {MinLetters} letters.";
        if (coverLetter.EnumerateRunes().Any(IsHidden))
            return "Cover letter must not contain hidden control characters.";

        return null;
    }

    // Control characters other than line breaks and tabs, and format characters such as right-to-left
    // overrides, which make the text read differently from what is stored.
    private static bool IsHidden(Rune rune) =>
        rune.Value is not ('\n' or '\r' or '\t') &&
        Rune.GetUnicodeCategory(rune) is UnicodeCategory.Control or UnicodeCategory.Format;
}
