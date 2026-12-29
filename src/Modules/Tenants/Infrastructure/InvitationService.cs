using System.Net;
using System.Security.Cryptography;
using System.Text;
using Ats.Modules.Tenants.Application;
using Ats.Modules.Tenants.Domain;
using Ats.Shared.Kernel;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Ats.Modules.Tenants.Infrastructure;

public sealed class InvitationService : IInvitationService
{
    private readonly TenantsDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IEmailSender _emailSender;
    private readonly IEmailTextProvider _emailText;
    private readonly ICurrentUser _currentUser;
    private readonly InvitationOptions _options;

    public InvitationService(
        TenantsDbContext db,
        UserManager<ApplicationUser> userManager,
        IEmailSender emailSender,
        IEmailTextProvider emailText,
        ICurrentUser currentUser,
        IOptions<InvitationOptions> options)
    {
        _db = db;
        _userManager = userManager;
        _emailSender = emailSender;
        _emailText = emailText;
        _currentUser = currentUser;
        _options = options.Value;
    }

    public async Task<Result> InviteAsync(string email, string role, CancellationToken ct = default)
    {
        if (!Roles.All.Contains(role))
            return Result.Failure(InvitationErrors.InvalidRole);

        var existing = await _userManager.FindByEmailAsync(email);
        if (existing is not null)
            return Result.Failure(InvitationErrors.EmailInUse);

        var rawToken = GenerateToken();
        var invitation = Invitation.Create(email, role, Hash(rawToken), _options.ValidDays);

        _db.Invitations.Add(invitation);
        await _db.SaveChangesAsync(ct);

        var link = $"{_options.AcceptBaseUrl}?token={rawToken}";

        // The invitee has no account yet, so use the inviter's language.
        var language = await ResolveInviterLanguageAsync(ct);

        var companyName = await _db.Tenants
            .Where(tenant => tenant.Id == invitation.TenantId)
            .Select(tenant => tenant.Name)
            .SingleAsync(ct);

        var body = _emailText.Get(
            EmailTextKeys.Company.InvitationBody,
            language,
            WebUtility.HtmlEncode(companyName),
            _emailText.Get(EmailTextKeys.Company.RolePrefix + role, language));
        var message = new EmailMessage(_emailText.Get(EmailTextKeys.Company.InvitationSubject, language), body, language)
        {
            Button = new EmailButton(
                _emailText.Get(EmailTextKeys.Company.InvitationButton, language), link, ShowsUrl: true),
            HtmlNote = _emailText.Get(EmailTextKeys.Company.InvitationNote, language, _options.ValidDays)
        };

        await _emailSender.SendAsync(email, message, ct);
        return Result.Success();
    }

    public async Task<Result> AcceptAsync(
        string token, string password, string firstName, string lastName, string preferredLanguage,
        CancellationToken ct = default)
    {
        var hash = Hash(token);
        var invitation = await _db.Invitations
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(i => i.TokenHash == hash, ct);

        if (invitation is null || !invitation.IsValid)
            return Result.Failure(InvitationErrors.InvalidToken);

        var user = new ApplicationUser
        {
            UserName = invitation.Email,
            Email = invitation.Email,
            FirstName = firstName,
            LastName = lastName,
            TenantId = invitation.TenantId,
            CreatedAtUtc = DateTime.UtcNow,
            PreferredLanguage = SupportedLanguages.Normalize(preferredLanguage),
            // The invite link already proved the address.
            EmailConfirmed = true
        };

        try
        {
            return await CreateMemberAsync(invitation, user, password, ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            // A parallel accept of the same link claimed it first.
            return Result.Failure(InvitationErrors.InvalidToken);
        }
    }

    // One transaction, so a failure part-way leaves the link usable and no user blocking the retry.
    private async Task<Result> CreateMemberAsync(
        Invitation invitation, ApplicationUser user, string password, CancellationToken ct)
    {
        await using var transaction = await _db.Database.BeginTransactionAsync(ct);

        // Claimed first: a parallel accept waits on this row, then fails the xmin check.
        invitation.MarkAccepted();
        await _db.SaveChangesAsync(ct);

        var created = await _userManager.CreateAsync(user, password);
        // Two companies can invite the same person; the account belongs to the first one accepted.
        if (created.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.DuplicateUserName)))
            return Result.Failure(InvitationErrors.EmailInUse);
        if (!created.Succeeded)
            return Result.Failure(InvitationErrors.CreationFailed(Describe(created)));

        var roleAdded = await _userManager.AddToRoleAsync(user, invitation.Role);
        if (!roleAdded.Succeeded)
            return Result.Failure(InvitationErrors.CreationFailed(Describe(roleAdded)));

        await transaction.CommitAsync(ct);
        return Result.Success();
    }

    private static string Describe(IdentityResult result) =>
        string.Join("; ", result.Errors.Select(e => e.Description));

    // Falls back to the default language rather than failing the invitation.
    private async Task<string> ResolveInviterLanguageAsync(CancellationToken ct)
    {
        if (_currentUser.UserId is not { } inviterId)
            return SupportedLanguages.Default;

        var language = await _db.Users
            .AsNoTracking()
            .Where(u => u.Id == inviterId)
            .Select(u => u.PreferredLanguage)
            .FirstOrDefaultAsync(ct);

        return SupportedLanguages.Normalize(language);
    }

    private static string GenerateToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(32);
        return Convert.ToBase64String(bytes)
            .Replace("+", "-").Replace("/", "_").Replace("=", "");
    }

    private static string Hash(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToBase64String(bytes);
    }
}
