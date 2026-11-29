using Ats.Modules.CandidateAccounts.Application;
using Ats.Modules.CandidateAccounts.Domain;
using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Ats.Modules.CandidateAccounts.Infrastructure;

public sealed class CandidateAuthService : ICandidateAuthService
{
    private readonly CandidateAccountsDbContext _db;
    private readonly ICandidatePasswordHasher _passwordHasher;
    private readonly ICandidateSessionIssuer _sessions;
    private readonly ICandidateEmailVerificationService _emailVerification;
    private readonly LoginLockoutOptions _lockout;
    private readonly ILogger<CandidateAuthService> _logger;

    public CandidateAuthService(
        CandidateAccountsDbContext db,
        ICandidatePasswordHasher passwordHasher,
        ICandidateSessionIssuer sessions,
        ICandidateEmailVerificationService emailVerification,
        IOptions<LoginLockoutOptions> lockout,
        ILogger<CandidateAuthService> logger)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _sessions = sessions;
        _emailVerification = emailVerification;
        _lockout = lockout.Value;
        _logger = logger;
    }

    public async Task<Result<CandidateAuthResult>> RegisterAsync(
        string email, string password, string firstName, string lastName, string preferredLanguage,
        bool acceptedConsent)
    {
        if (!acceptedConsent)
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.ConsentRequired);

        if (!CandidatePasswordPolicy.IsAcceptable(password))
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.PasswordTooShort);

        var normalizedEmail = CandidateAccount.NormalizeEmail(email);

        var emailTaken = await _db.CandidateAccounts.AnyAsync(c => c.Email == normalizedEmail);
        if (emailTaken)
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.EmailAlreadyRegistered);

        var passwordHash = _passwordHasher.Hash(password);
        // An unknown language falls back to English instead of failing the registration.
        var account = CandidateAccount.Register(
            email, passwordHash, firstName, lastName, SupportedLanguages.Normalize(preferredLanguage));
        account.AcceptConsent(CandidateConsent.CurrentVersion, DateTime.UtcNow);
        _db.CandidateAccounts.Add(account);

        try
        {
            await _db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // A concurrent registration with the same email won the race.
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.EmailAlreadyRegistered);
        }

        // Login is not gated on verification, only applying is. Someone who mistyped their address
        // can still sign in and fix it. A mail failure is logged by the service and can be resent.
        await _emailVerification.SendAsync(account.Id);

        return Result.Success(await _sessions.IssueAsync(account));
    }

    public async Task<Result<CandidateAuthResult>> LoginAsync(string email, string password)
    {
        var normalizedEmail = CandidateAccount.NormalizeEmail(email);
        var account = await _db.CandidateAccounts.FirstOrDefaultAsync(c => c.Email == normalizedEmail);

        // Same error as a wrong password, so the response doesn't reveal whether the email exists.
        if (account is null)
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.InvalidCredentials);

        // Checked before the password, otherwise guesses during a lockout would keep extending it.
        var nowUtc = DateTime.UtcNow;
        if (account.IsLockedOut(nowUtc))
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.InvalidCredentials);

        if (!_passwordHasher.Verify(account.PasswordHash, password))
        {
            await SaveCounterChangeAsync(account, current =>
            {
                // A parallel failure may have locked it since we read it; guesses during a lockout don't count.
                if (current.IsLockedOut(nowUtc))
                    return false;

                current.RegisterFailedLogin(_lockout.MaxFailedAttempts, _lockout.LockoutDuration, nowUtc);
                return true;
            });
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.InvalidCredentials);
        }

        if (account.FailedLoginCount > 0)
        {
            await SaveCounterChangeAsync(account, current =>
            {
                current.ClearLockout();
                return true;
            });
        }

        // Frozen and pending accounts may sign in to reactivate or cancel. Deleted ones are filtered out above.
        return Result.Success(await _sessions.IssueAsync(account));
    }

    // Parallel logins to one account race on its failure counter. xmin makes the losing saves fail
    // instead of overwriting, and the loser rereads the row and applies its change again, so every
    // failure is counted. Each conflict means another login's save went through, so after
    // MaxFailedAttempts conflicts the account is locked and the reread stops the loop.
    private async Task SaveCounterChangeAsync(CandidateAccount account, Func<CandidateAccount, bool> applyChange)
    {
        for (var attempt = 1; ; attempt++)
        {
            if (!applyChange(account))
                return;

            try
            {
                await _db.SaveChangesAsync();
                return;
            }
            catch (DbUpdateConcurrencyException) when (attempt <= _lockout.MaxFailedAttempts)
            {
                await _db.Entry(account).ReloadAsync();
            }
        }
    }

    public async Task<Result<CandidateAuthResult>> RefreshAsync(string refreshToken)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.InvalidRefreshToken);

        var stored = await _sessions.FindAsync(refreshToken);
        if (stored is null)
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.InvalidRefreshToken);

        if (stored.IsRevoked)
            return await RejectReuseAsync(stored);

        var account = await _db.CandidateAccounts
            .FirstOrDefaultAsync(c => c.Id == stored.CandidateAccountId);
        if (account is null)
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.InvalidRefreshToken);

        // Without this, a stolen refresh token would survive a password or email change.
        if (!stored.CanBeRedeemedWith(account.SecurityStamp))
            return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.InvalidRefreshToken);

        try
        {
            return Result.Success(await _sessions.RotateAsync(stored, account));
        }
        catch (DbUpdateConcurrencyException)
        {
            // A parallel refresh spent this token first.
            return await RejectReuseAsync(stored);
        }
    }

    // A spent token coming back means someone else holds a copy. There is no telling which side is
    // the thief, so the whole session ends and the real candidate signs in again.
    private async Task<Result<CandidateAuthResult>> RejectReuseAsync(CandidateRefreshToken spent)
    {
        var revoked = await _sessions.RevokeFamilyAsync(spent.FamilyId);

        _logger.LogWarning(
            "Spent refresh token reused for candidate {CandidateAccountId}; revoked {RevokedCount} token(s) in family {FamilyId}",
            spent.CandidateAccountId, revoked, spent.FamilyId);

        return Result.Failure<CandidateAuthResult>(CandidateAuthErrors.InvalidRefreshToken);
    }

    // Ends the whole session, so a refresh racing the logout can't leave a live successor behind.
    public async Task<Result> LogoutAsync(string refreshToken)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
            return Result.Success();

        var stored = await _sessions.FindAsync(refreshToken);

        if (stored is not null)
            await _sessions.RevokeFamilyAsync(stored.FamilyId);

        return Result.Success();
    }

    public async Task<Result<CurrentCandidateDto>> GetCurrentCandidateAsync(Guid candidateAccountId)
    {
        var account = await _db.CandidateAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == candidateAccountId);

        if (account is null)
            return Result.Failure<CurrentCandidateDto>(CandidateAuthErrors.NotFound);

        return Result.Success(new CurrentCandidateDto(
            account.Id, account.Email, account.FirstName, account.LastName, account.Status,
            account.IsEmailVerified, account.DeletionDueAtUtc));
    }
}
