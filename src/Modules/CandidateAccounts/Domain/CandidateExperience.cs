namespace Ats.Modules.CandidateAccounts.Domain;

public sealed record ExperienceDetails(string? Company, string? Position, DateOnly StartedOn, DateOnly? EndedOn);

public sealed class CandidateExperience
{
    public Guid Id { get; private set; }
    public string Company { get; private set; } = null!;
    public string Position { get; private set; } = null!;

    // Always the first day of a month.
    public DateOnly StartedOn { get; private set; }

    // Null while still working there.
    public DateOnly? EndedOn { get; private set; }

    private CandidateExperience() { }

    internal static CandidateExperience Create(ExperienceDetails details, DateOnly today)
    {
        var experience = new CandidateExperience { Id = Guid.NewGuid() };
        experience.Change(details, today);
        return experience;
    }

    // Everything is checked before anything is set, so a rejected change leaves the entry as it was.
    internal void Change(ExperienceDetails details, DateOnly today)
    {
        var company = ResumeEntryRules.Text(details.Company, ResumeEntryRules.MaxTextLength, "Company");
        var position = ResumeEntryRules.Text(details.Position, ResumeEntryRules.MaxTextLength, "Position");
        var (startedOn, endedOn) = ResumeEntryRules.Period(details.StartedOn, details.EndedOn, today);

        Company = company;
        Position = position;
        StartedOn = startedOn;
        EndedOn = endedOn;
    }
}
