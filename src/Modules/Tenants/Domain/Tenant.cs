using Ats.Shared.Kernel;

namespace Ats.Modules.Tenants.Domain;

public sealed class Tenant
{
    public const int DescriptionMaxLength = 2000;
    public const int WebsiteMaxLength = 300;
    public const int LocationMaxLength = 200;
    public const int SocialLinkMaxLength = 300;
    public const int EarliestFoundedYear = 1800;
    public const int LogoKeyMaxLength = 200;

    public Guid Id { get; private set; }
    public string Name { get; private set; } = null!;
    public string Slug { get; private set; } = null!;
    public TenantStatus Status { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }

    public string? Description { get; private set; }
    public string? Website { get; private set; }
    public string? Location { get; private set; }

    public CompanySector? Sector { get; private set; }
    public EmployeeCountRange? EmployeeCount { get; private set; }
    public int? FoundedYear { get; private set; }

    public string? LinkedInUrl { get; private set; }
    public string? InstagramUrl { get; private set; }
    public string? XUrl { get; private set; }
    public string? GitHubUrl { get; private set; }

    private List<Benefit> _benefits = [];
    public IReadOnlyList<Benefit> Benefits => _benefits;

    // Every upload gets a new key, so the file name doubles as a version for caching.
    public string? LogoKey { get; private set; }
    public string? LogoId => LogoKey is null ? null : Path.GetFileNameWithoutExtension(LogoKey);

    // Changes on every save. The profile form sends back the one it loaded.
    public uint Version { get; private set; }

    private Tenant(Guid id, string name, string slug, TenantStatus status, DateTime createdAtUtc)
    {
        Id = id;
        Name = name;
        Slug = slug;
        Status = status;
        CreatedAtUtc = createdAtUtc;
    }

    private Tenant() { }

    public static Tenant Create(string name, string slug)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Tenant name is required.", nameof(name));
        if (string.IsNullOrWhiteSpace(slug))
            throw new ArgumentException("Tenant slug is required.", nameof(slug));

        return new Tenant(Guid.NewGuid(), name, slug.ToLowerInvariant(), TenantStatus.Trial, DateTime.UtcNow);
    }

    // Blank input becomes null, so the careers page hides the section instead of rendering it empty.
    public void UpdateProfile(string? description, string? website, string? location)
    {
        Description = Normalize(description, DescriptionMaxLength, nameof(description));
        Website = Normalize(website, WebsiteMaxLength, nameof(website));
        Location = Normalize(location, LocationMaxLength, nameof(location));
    }

    public void UpdateCompanyFacts(CompanySector? sector, EmployeeCountRange? employeeCount, int? foundedYear)
    {
        if (sector is { } pickedSector && !Enum.IsDefined(pickedSector))
            throw new ArgumentException("Unknown sector.", nameof(sector));
        if (employeeCount is { } pickedRange && !Enum.IsDefined(pickedRange))
            throw new ArgumentException("Unknown employee count range.", nameof(employeeCount));
        if (foundedYear is { } year && !IsPlausibleFoundedYear(year))
            throw new ArgumentOutOfRangeException(nameof(foundedYear), year, "Founded year is out of range.");

        Sector = sector;
        EmployeeCount = employeeCount;
        FoundedYear = foundedYear;
    }

    public static bool IsPlausibleFoundedYear(int year) =>
        year >= EarliestFoundedYear && year <= DateTime.UtcNow.Year;

    // Which host each link may point to is checked before this, where it can return a typed error.
    public void UpdateSocialLinks(string? linkedInUrl, string? instagramUrl, string? xUrl, string? gitHubUrl)
    {
        LinkedInUrl = Normalize(linkedInUrl, SocialLinkMaxLength, nameof(linkedInUrl));
        InstagramUrl = Normalize(instagramUrl, SocialLinkMaxLength, nameof(instagramUrl));
        XUrl = Normalize(xUrl, SocialLinkMaxLength, nameof(xUrl));
        GitHubUrl = Normalize(gitHubUrl, SocialLinkMaxLength, nameof(gitHubUrl));
    }

    // Kept in the enum's order, so the page lists them the same way whatever order they were picked in.
    public void ReplaceBenefits(IEnumerable<Benefit> benefits)
    {
        var picked = benefits.Distinct().Order().ToList();
        if (picked.Any(benefit => !Enum.IsDefined(benefit)))
            throw new ArgumentException("Unknown benefit.", nameof(benefits));

        _benefits = picked;
    }

    private static string? Normalize(string? value, int maxLength, string paramName)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        var trimmed = value.Trim();
        if (trimmed.Length > maxLength)
            throw new ArgumentException($"Value exceeds the {maxLength}-character limit.", paramName);

        return trimmed;
    }

    // Both return the key they replaced, so the caller deletes that file only after the save.
    public string? ReplaceLogo(string logoKey)
    {
        if (string.IsNullOrWhiteSpace(logoKey) || logoKey.Length > LogoKeyMaxLength)
            throw new ArgumentException("Invalid logo key.", nameof(logoKey));

        var replaced = LogoKey;
        LogoKey = logoKey;
        return replaced;
    }

    public string? RemoveLogo()
    {
        var removed = LogoKey;
        LogoKey = null;
        return removed;
    }

    public void Activate() => Status = TenantStatus.Active;

    public void Suspend()
    {
        if (Status == TenantStatus.Suspended)
            throw new InvalidOperationException("Tenant is already suspended.");
        Status = TenantStatus.Suspended;
    }
}

public enum TenantStatus
{
    Trial,
    Active,
    Suspended
}