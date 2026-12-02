using Ats.Shared.Kernel;

namespace Ats.Modules.Applications.Domain;

// Someone who applied to a job in this tenant. One per (TenantId, CandidateAccountId). The email and
// name are a copy of the account's, kept for the company's views and the status emails.
public sealed class Candidate : ITenantScoped, IAuditable, ISoftDeletable
{
    public Guid Id { get; private set; }
    public Guid TenantId { get; private set; }

    // Null on rows from before accounts were linked, and after erasure.
    public Guid? CandidateAccountId { get; private set; }
    public string Email { get; private set; } = null!;
    public string FirstName { get; private set; } = null!;
    public string LastName { get; private set; } = null!;
    public string? Phone { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public Guid? CreatedBy { get; private set; }
    public DateTime? ModifiedAtUtc { get; private set; }
    public Guid? ModifiedBy { get; private set; }
    public bool IsDeleted { get; private set; }
    public DateTime? DeletedAtUtc { get; private set; }
    public Guid? DeletedBy { get; private set; }

    private Candidate() { }

    private Candidate(
        Guid id, Guid? candidateAccountId, string email, string firstName, string lastName, string? phone)
    {
        Id = id;
        CandidateAccountId = candidateAccountId;
        Email = email;
        FirstName = firstName;
        LastName = lastName;
        Phone = phone;
    }

    public static Candidate Create(
        string email, string firstName, string lastName, string? phone = null, Guid? candidateAccountId = null)
    {
        if (string.IsNullOrWhiteSpace(email))
            throw new ArgumentException("Email is required.", nameof(email));
        if (string.IsNullOrWhiteSpace(firstName))
            throw new ArgumentException("First name is required.", nameof(firstName));
        if (string.IsNullOrWhiteSpace(lastName))
            throw new ArgumentException("Last name is required.", nameof(lastName));

        return new Candidate(
            Guid.NewGuid(), candidateAccountId, NormalizeEmail(email), firstName.Trim(), lastName.Trim(),
            string.IsNullOrWhiteSpace(phone) ? null : phone.Trim());
    }

    // The account's email and name win: they may have changed since the last application.
    public void RefreshFromAccount(string email, string firstName, string lastName)
    {
        ChangeEmail(email);
        FirstName = firstName.Trim();
        LastName = lastName.Trim();
    }

    public void ChangeEmail(string email)
    {
        if (string.IsNullOrWhiteSpace(email))
            throw new ArgumentException("Email is required.", nameof(email));

        Email = NormalizeEmail(email);
    }

    // A blank field means "nothing new", not "clear it": the form field is optional, and wiping a
    // working phone number is the worse mistake.
    public void UpdatePhone(string? phone)
    {
        if (!string.IsNullOrWhiteSpace(phone))
            Phone = phone.Trim();
    }

    public const string AnonymizedFirstName = "Deleted";
    public const string AnonymizedLastName = "candidate";

    // The row stays because applications point to it. Unlinking the account means a later application
    // from the same person starts a new row instead of putting a name back on the erased one.
    public void Erase()
    {
        CandidateAccountId = null;
        Email = AnonymizedEmail.For(Id);
        FirstName = AnonymizedFirstName;
        LastName = AnonymizedLastName;
        Phone = null;
    }

    // Lowercased so the unique index is case-insensitive without relying on DB collation.
    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();
}
