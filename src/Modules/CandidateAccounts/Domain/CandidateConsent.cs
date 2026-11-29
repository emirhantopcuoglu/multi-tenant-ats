namespace Ats.Modules.CandidateAccounts.Domain;

// The consent asked for at sign-up. Its text is in the web app (candidateAuth.consent); bump the version
// when that text changes, so each account shows which text it was given.
public static class CandidateConsent
{
    public const string CurrentVersion = "2026-11";

    public const int MaxVersionLength = 20;
}
