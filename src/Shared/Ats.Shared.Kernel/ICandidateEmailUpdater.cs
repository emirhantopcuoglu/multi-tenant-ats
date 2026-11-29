namespace Ats.Shared.Kernel;

// Implemented by each module that keeps a copy of a candidate's email, so a confirmed email change
// reaches it without the account knowing the modules. Otherwise status emails keep going to the old
// address, which may belong to someone else by then.
public interface ICandidateEmailUpdater
{
    Task UpdateEmailAsync(Guid candidateAccountId, string newEmail, CancellationToken cancellationToken = default);
}
