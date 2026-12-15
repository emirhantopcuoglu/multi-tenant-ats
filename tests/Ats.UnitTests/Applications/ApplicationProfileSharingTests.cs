using Ats.Modules.Applications.Domain;

namespace Ats.UnitTests.Applications;

public class ApplicationProfileSharingTests
{
    private static Application CreateActive(Guid? candidateAccountId) =>
        Application.Create(
            jobId: Guid.NewGuid(), candidateId: Guid.NewGuid(), candidateAccountId: candidateAccountId,
            initialStageId: Guid.NewGuid(), cvFileKey: "tenant/app/cv.pdf");

    [Fact]
    public void A_rejected_application_should_still_share_the_profile()
    {
        var application = CreateActive(Guid.NewGuid());
        Assert.True(application.IsCandidateProfileShared);

        application.Reject("Not a fit", Guid.NewGuid());

        Assert.True(application.IsCandidateProfileShared);
    }

    [Fact]
    public void Withdrawing_should_take_the_profile_back()
    {
        var application = CreateActive(Guid.NewGuid());

        application.Withdraw();

        Assert.False(application.IsCandidateProfileShared);
    }

    [Fact]
    public void An_erased_application_should_not_share_the_profile()
    {
        var application = CreateActive(Guid.NewGuid());
        application.Reject("Not a fit", Guid.NewGuid());

        application.ErasePersonalData();

        Assert.False(application.IsCandidateProfileShared);
    }

    [Fact]
    public void An_application_without_an_account_should_not_share_a_profile()
    {
        Assert.False(CreateActive(candidateAccountId: null).IsCandidateProfileShared);
    }

    [Fact]
    public void MarkProfileViewed_should_stamp_only_the_first_view()
    {
        var application = CreateActive(Guid.NewGuid());

        var firstCall = application.MarkProfileViewed();
        var stampedAt = application.FirstProfileViewedAtUtc;
        var secondCall = application.MarkProfileViewed();

        Assert.True(firstCall);
        Assert.False(secondCall);
        Assert.NotNull(stampedAt);
        Assert.Equal(stampedAt, application.FirstProfileViewedAtUtc);
    }
}
