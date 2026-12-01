using System.Globalization;
using System.Text;
using Ats.Shared.Kernel;

namespace Ats.Modules.Jobs.Domain;

public sealed class Job : ITenantScoped, IAuditable, ISoftDeletable
{
    // How long a posting stays open. An expired one can be published once more for the same period.
    public const int PublicationDays = 30;

    // For a title with no a-z or 0-9 in it, such as one written in Cyrillic.
    private const string FallbackSlugWord = "job";

    public Guid Id { get; private set; }
    public Guid TenantId { get; private set; }
    public string Title { get; private set; } = null!;
    public string Description { get; private set; } = null!;
    public string Department { get; private set; } = null!;
    public string City { get; private set; } = null!;
    public string? Country { get; private set; }
    public EmploymentType EmploymentType { get; private set; }
    public ExperienceLevel ExperienceLevel { get; private set; }
    public WorkArrangement WorkArrangement { get; private set; }
    public SalaryRange? SalaryRange { get; private set; }

    private List<JobBenefit> _benefits = [];
    public IReadOnlyList<JobBenefit> Benefits => _benefits;
    public JobStatus Status { get; private set; }
    public string Slug { get; private set; } = null!;
    public DateTime? PublishedAtUtc { get; private set; }
    public DateTime? ExpiresAtUtc { get; private set; }

    // Also when the retention period of the applications the company never closed starts.
    public DateTime? ClosedAtUtc { get; private set; }
    public JobCloseReason? CloseReason { get; private set; }
    public DateTime? RepublishedAtUtc { get; private set; }

    public bool CanBeRepublished =>
        Status == JobStatus.Closed && CloseReason == JobCloseReason.Expired && RepublishedAtUtc is null;

    // Changes on every save. The edit form sends back the one it loaded.
    public uint Version { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public Guid? CreatedBy { get; private set; }
    public DateTime? ModifiedAtUtc { get; private set; }
    public Guid? ModifiedBy { get; private set; }
    public bool IsDeleted { get; private set; }
    public DateTime? DeletedAtUtc { get; private set; }
    public Guid? DeletedBy { get; private set; }

    private Job(
        Guid id, string title, string description, string department, string city, string? country,
        EmploymentType employmentType, ExperienceLevel experienceLevel, WorkArrangement workArrangement,
        SalaryRange? salaryRange, string slug, Guid createdBy)
    {
        Id = id;
        Title = title;
        Description = description;
        Department = department;
        City = city;
        Country = country;
        EmploymentType = employmentType;
        ExperienceLevel = experienceLevel;
        WorkArrangement = workArrangement;
        SalaryRange = salaryRange;
        Slug = slug;
        Status = JobStatus.Draft;
        CreatedBy = createdBy;
        CreatedAtUtc = DateTime.UtcNow;
    }

    private Job() { }

    public static Job Create(
        string title, string description, string department, string city, string? country,
        EmploymentType employmentType, ExperienceLevel experienceLevel, WorkArrangement workArrangement,
        SalaryRange? salaryRange, Guid createdBy)
    {
        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("Title is required.", nameof(title));

        var slug = GenerateSlug(title);

        return new Job(
            Guid.NewGuid(), title, description ?? string.Empty, department ?? string.Empty,
            city ?? string.Empty, country, employmentType, experienceLevel, workArrangement,
            salaryRange, slug, createdBy);
    }

    public void Publish()
    {
        if (Status != JobStatus.Draft)
            throw new InvalidOperationException("Only a draft job can be published.");
        if (string.IsNullOrWhiteSpace(Title) || string.IsNullOrWhiteSpace(Description))
            throw new InvalidOperationException("Title and description are required to publish.");

        OpenFor(DateTime.UtcNow);
    }

    public void Close(JobCloseReason reason)
    {
        if (Status != JobStatus.Published)
            throw new InvalidOperationException("Only a published job can be closed.");
        if (reason == JobCloseReason.Expired)
            throw new InvalidOperationException("A job expires on its own; pick another reason.");

        CloseAt(DateTime.UtcNow, reason);
    }

    // Closed at the expiry time, not when the job got to it, so the retention period isn't stretched.
    public void Expire(DateTime nowUtc)
    {
        if (Status != JobStatus.Published || ExpiresAtUtc is not { } expiresAtUtc || expiresAtUtc > nowUtc)
            throw new InvalidOperationException("Only a published job past its expiry date can expire.");

        CloseAt(expiresAtUtc, JobCloseReason.Expired);
    }

    public void Republish()
    {
        if (!CanBeRepublished)
            throw new InvalidOperationException("Only an expired job can be published again, and only once.");

        var nowUtc = DateTime.UtcNow;
        RepublishedAtUtc = nowUtc;
        ClosedAtUtc = null;
        CloseReason = null;
        OpenFor(nowUtc);
    }

    // Archiving an open job closes it too, or its applications would never reach their retention period.
    public void Archive()
    {
        if (Status == JobStatus.Archived)
            throw new InvalidOperationException("Job is already archived.");

        if (Status == JobStatus.Published)
            ClosedAtUtc = DateTime.UtcNow;

        Status = JobStatus.Archived;
    }

    private void OpenFor(DateTime nowUtc)
    {
        Status = JobStatus.Published;
        PublishedAtUtc = nowUtc;
        ExpiresAtUtc = nowUtc.AddDays(PublicationDays);
    }

    private void CloseAt(DateTime closedAtUtc, JobCloseReason reason)
    {
        Status = JobStatus.Closed;
        ClosedAtUtc = closedAtUtc;
        CloseReason = reason;
    }

    public void UpdateDetails(
        string title, string description, string department, string city, string? country,
        EmploymentType employmentType, ExperienceLevel experienceLevel,
        WorkArrangement workArrangement, SalaryRange? salaryRange)
    {
        if (Status == JobStatus.Archived)
            throw new InvalidOperationException("An archived job cannot be edited.");

        Title = string.IsNullOrWhiteSpace(title) ? Title : title;
        Description = description ?? Description;
        Department = department ?? Department;
        City = city ?? City;
        Country = country;
        EmploymentType = employmentType;
        ExperienceLevel = experienceLevel;
        WorkArrangement = workArrangement;
        SalaryRange = salaryRange;
    }

    // Kept in the enum's order, so the page lists them the same way whatever order they were picked in.
    public void ReplaceBenefits(IEnumerable<JobBenefit> benefits)
    {
        if (Status == JobStatus.Archived)
            throw new InvalidOperationException("An archived job cannot be edited.");

        var picked = benefits.Distinct().Order().ToList();
        if (picked.Any(benefit => !Enum.IsDefined(benefit)))
            throw new ArgumentException("Unknown benefit.", nameof(benefits));

        _benefits = picked;
    }

    // Plain a-z, so the link reads the same in the address bar instead of as %C4%B1 escapes. The suffix
    // keeps it unique when two jobs share a title.
    private static string GenerateSlug(string title)
    {
        var readable = ReadableSlugPart(title);
        return $"{(readable.Length > 0 ? readable : FallbackSlugWord)}-{Guid.NewGuid().ToString()[..8]}";
    }

    // Accents come off (é to e, İ to i) and Turkish ı, which has none, is mapped by hand. Lowercased after
    // that, because the invariant culture leaves İ as it is. Anything else that isn't a-z or 0-9 becomes
    // a single hyphen between words.
    private static string ReadableSlugPart(string title)
    {
        var decomposed = title.Replace('ı', 'i').Normalize(NormalizationForm.FormD).ToLowerInvariant();
        var builder = new StringBuilder(decomposed.Length);
        foreach (var c in decomposed)
        {
            if (char.IsAsciiLetterOrDigit(c))
                builder.Append(c);
            else if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark
                     && builder.Length > 0 && builder[^1] != '-')
                builder.Append('-');
        }

        return builder.ToString().TrimEnd('-');
    }
}
