using Asp.Versioning;
using Ats.Modules.CandidateAccounts.Application;
using Ats.Shared.Kernel;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Ats.Modules.CandidateAccounts.Api;

[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/candidate/auth")]
public sealed class CandidateAuthController : ControllerBase
{
    private readonly ICandidateAuthService _authService;
    private readonly ICandidatePasswordResetService _passwordResetService;
    private readonly ICandidateEmailVerificationService _emailVerificationService;
    private readonly ICurrentUser _currentUser;

    public CandidateAuthController(
        ICandidateAuthService authService,
        ICandidatePasswordResetService passwordResetService,
        ICandidateEmailVerificationService emailVerificationService,
        ICurrentUser currentUser)
    {
        _authService = authService;
        _passwordResetService = passwordResetService;
        _emailVerificationService = emailVerificationService;
        _currentUser = currentUser;
    }

    // A missing or unknown PreferredLanguage falls back to English. A missing AcceptedConsent is a no.
    public sealed record RegisterRequest(
        string Email, string Password, string FirstName, string LastName, string? PreferredLanguage,
        bool AcceptedConsent);
    public sealed record LoginRequest(string Email, string Password);
    // The refresh token is never in a body; it goes out and comes back in CandidateSessionCookie.
    public sealed record SessionResponse(string AccessToken);
    public sealed record ForgotPasswordRequest(string Email);
    public sealed record ResetPasswordRequest(string Token, string NewPassword);
    public sealed record VerifyEmailRequest(string Token);

    [HttpPost("register")]
    [EnableRateLimiting(RateLimitPolicies.PerIp)]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        var result = await _authService.RegisterAsync(
            request.Email, request.Password, request.FirstName, request.LastName,
            request.PreferredLanguage ?? SupportedLanguages.Default, request.AcceptedConsent);

        return result.IsSuccess
            ? StartSession(result.Value)
            : BadRequest(new { result.Error.Code, result.Error.Message });
    }

    [HttpPost("login")]
    [EnableRateLimiting(RateLimitPolicies.PerIp)]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var result = await _authService.LoginAsync(request.Email, request.Password);

        return result.IsSuccess
            ? StartSession(result.Value)
            : Unauthorized(new { result.Error.Code, result.Error.Message });
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.SessionRefresh)]
    public async Task<IActionResult> Refresh()
    {
        var result = CandidateSessionCookie.Read(Request) is { } refreshToken
            ? await _authService.RefreshAsync(refreshToken)
            : Result.Failure<CandidateAuthResult>(CandidateAuthErrors.InvalidRefreshToken);

        if (result.IsSuccess)
            return StartSession(result.Value);

        // 401 so the client drops the session and signs in again.
        CandidateSessionCookie.Delete(Response);
        return Unauthorized(new { result.Error.Code, result.Error.Message });
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout()
    {
        if (CandidateSessionCookie.Read(Request) is { } refreshToken)
            await _authService.LogoutAsync(refreshToken);

        CandidateSessionCookie.Delete(Response);
        return NoContent();
    }

    // Always 204, so it can't be used to check which emails are registered.
    [HttpPost("forgot-password")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.PerIp)]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest request)
    {
        await _passwordResetService.RequestAsync(request.Email, HttpContext.RequestAborted);
        return NoContent();
    }

    [HttpPost("reset-password")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.PerIp)]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request)
    {
        var result = await _passwordResetService.ResetAsync(
            request.Token, request.NewPassword, HttpContext.RequestAborted);

        // No session is returned; the user signs in with the new password.
        return result.IsSuccess
            ? NoContent()
            : BadRequest(new { result.Error.Code, result.Error.Message });
    }

    // Anonymous: the link may be opened on a device with no session.
    [HttpPost("verify-email")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.PerIp)]
    public async Task<IActionResult> VerifyEmail(VerifyEmailRequest request)
    {
        var result = await _emailVerificationService.ConfirmAsync(
            request.Token, HttpContext.RequestAborted);

        return result.IsSuccess
            ? NoContent()
            : BadRequest(new { result.Error.Code, result.Error.Message });
    }

    [HttpPost("resend-verification")]
    [Authorize(Policy = Policies.CandidateOnly)]
    [EnableRateLimiting(RateLimitPolicies.PerIp)]
    public async Task<IActionResult> ResendVerification()
    {
        if (_currentUser.UserId is not { } candidateAccountId)
            return Unauthorized();

        var result = await _emailVerificationService.SendAsync(
            candidateAccountId, HttpContext.RequestAborted);

        return result.IsSuccess
            ? NoContent()
            : BadRequest(new { result.Error.Code, result.Error.Message });
    }

    [HttpGet("me")]
    [Authorize(Policy = Policies.CandidateOnly)]
    public async Task<IActionResult> Me()
    {
        if (_currentUser.UserId is not { } candidateAccountId)
            return Unauthorized();

        var result = await _authService.GetCurrentCandidateAsync(candidateAccountId);

        return result.IsSuccess
            ? Ok(result.Value)
            : NotFound(new { result.Error.Code, result.Error.Message });
    }

    private OkObjectResult StartSession(CandidateAuthResult session)
    {
        CandidateSessionCookie.Write(Response, session.RefreshToken, session.RefreshTokenExpiresAtUtc);
        return Ok(new SessionResponse(session.AccessToken));
    }
}
