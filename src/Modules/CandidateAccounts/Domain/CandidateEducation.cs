namespace Ats.Modules.CandidateAccounts.Domain;

public sealed record EducationDetails(
    EducationLevel Level, string? School, string? Department, DateOnly StartedOn, DateOnly? EndedOn);

public sealed class CandidateEducation
{
    public Guid Id { get; private set; }
    public EducationLevel Level { get; private set; }
    public string School { get; private set; } = null!;

    // Null for high school, which has no department.
    public string? Department { get; private set; }

    // Always the first day of a month.
    public DateOnly StartedOn { get; private set; }

    // Null while still studying.
    public DateOnly? EndedOn { get; private set; }

    private CandidateEducation() { }

    internal static CandidateEducation Create(EducationDetails details, DateOnly today)
    {
        var education = new CandidateEducation { Id = Guid.NewGuid() };
        education.Change(details, today);
        return education;
    }

    // Everything is checked before anything is set, so a rejected change leaves the entry as it was.
    internal void Change(EducationDetails details, DateOnly today)
    {
        if (!Enum.IsDefined(details.Level))
            throw new ArgumentException("Unknown education level.", nameof(details));

        var school = ResumeEntryRules.Text(details.School, ResumeEntryRules.MaxSchoolLength, "School");
        var department = details.Level == EducationLevel.HighSchool
            ? null
            : ResumeEntryRules.Text(details.Department, ResumeEntryRules.MaxTextLength, "Department");
        var (startedOn, endedOn) = ResumeEntryRules.Period(details.StartedOn, details.EndedOn, today);

        Level = details.Level;
        School = school;
        Department = department;
        StartedOn = startedOn;
        EndedOn = endedOn;
    }
}
