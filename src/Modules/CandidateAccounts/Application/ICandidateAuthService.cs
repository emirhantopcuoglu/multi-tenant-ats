using Ats.Modules.CandidateAccounts.Domain;
using Ats.Shared.Kernel;

namespace Ats.Modules.CandidateAccounts.Application;

public sealed record CandidateAuthResult(string AccessToken, string RefreshToken, DateTime RefreshTokenExpiresAtUtc);

// Status, IsEmailVerified and DeletionDueAtUtc drive the reactivate and cancel-deletion screens and the verify banner.
public sealed record CurrentCandidateDto(
    Guid Id, string Email, string FirstName, string LastName, CandidateAccountStatus Status,
    bool IsEmailVerified, DateTime? DeletionDueAtUtc);

public interface ICandidateAuthService
{
    // The verification email is sent during this call, in this language. No account without the consent.
    Task<Result<CandidateAuthResult>> RegisterAsync(
        string email, string password, string firstName, string lastName, string preferredLanguage,
        bool acceptedConsent);
    Task<Result<CandidateAuthResult>> LoginAsync(string email, string password);

    /// <summary>
    /// Exchanges a refresh token for a new pair and revokes the old one. Tokens issued before the
    /// last security stamp rotation are rejected.
    /// </summary>
    Task<Result<CandidateAuthResult>> RefreshAsync(string refreshToken);

    /// <summary>Revokes the presented refresh token. Succeeds even if it was already unusable.</summary>
    Task<Result> LogoutAsync(string refreshToken);

    Task<Result<CurrentCandidateDto>> GetCurrentCandidateAsync(Guid candidateAccountId);
}
