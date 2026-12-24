using Ats.Modules.Interviews.Application.Interviews;
using Ats.Modules.Interviews.Domain;
using Ats.Shared.Contracts.Applications;

namespace Ats.UnitTests.Interviews;

public sealed class InterviewRoomAccessTests
{
    private static readonly DateTime StartsAtUtc = new(2027, 3, 1, 10, 0, 0, DateTimeKind.Utc);
    private static readonly Guid CandidateAccountId = Guid.NewGuid();
    private static readonly Guid InterviewerId = Guid.NewGuid();

    [Fact]
    public void should_let_the_applications_candidate_in()
    {
        var facts = Facts(NewInterview());

        var decision = InterviewRoomAccess.Evaluate(Candidate(CandidateAccountId), facts, StartsAtUtc);

        Assert.True(decision.HasAccess);
        Assert.Equal(InterviewRoomState.Open, decision.State);
    }

    [Fact]
    public void should_refuse_another_candidate()
    {
        var facts = Facts(NewInterview());

        Assert.False(InterviewRoomAccess.Evaluate(Candidate(Guid.NewGuid()), facts, StartsAtUtc).HasAccess);
    }

    [Fact]
    public void should_refuse_any_candidate_when_the_application_has_no_account()
    {
        // Applications from before candidate accounts have no owner to match.
        var facts = Facts(NewInterview(), candidateAccountId: null);

        Assert.False(InterviewRoomAccess.Evaluate(Candidate(Guid.Empty), facts, StartsAtUtc).HasAccess);
    }

    [Fact]
    public void should_let_a_panel_member_of_the_interviews_tenant_in()
    {
        var interview = NewInterview();

        var decision = InterviewRoomAccess.Evaluate(
            CompanyUser(InterviewerId, interview.TenantId), Facts(interview), StartsAtUtc);

        Assert.True(decision.HasAccess);
    }

    [Fact]
    public void should_refuse_a_panel_member_signed_in_to_another_tenant()
    {
        var facts = Facts(NewInterview());

        Assert.False(InterviewRoomAccess.Evaluate(
            CompanyUser(InterviewerId, Guid.NewGuid()), facts, StartsAtUtc).HasAccess);
    }

    [Fact]
    public void should_refuse_a_company_user_without_a_tenant()
    {
        var facts = Facts(NewInterview());

        Assert.False(InterviewRoomAccess.Evaluate(CompanyUser(InterviewerId, null), facts, StartsAtUtc).HasAccess);
    }

    [Fact]
    public void should_refuse_a_company_user_who_is_not_on_the_panel()
    {
        var interview = NewInterview();

        Assert.False(InterviewRoomAccess.Evaluate(
            CompanyUser(Guid.NewGuid(), interview.TenantId), Facts(interview), StartsAtUtc).HasAccess);
    }

    // Each token type is matched against its own seat only.
    [Fact]
    public void should_refuse_a_candidate_token_that_carries_a_panel_members_id()
    {
        var facts = Facts(NewInterview());

        Assert.False(InterviewRoomAccess.Evaluate(Candidate(InterviewerId), facts, StartsAtUtc).HasAccess);
    }

    [Fact]
    public void should_refuse_a_company_token_that_carries_the_candidates_id()
    {
        var interview = NewInterview();

        Assert.False(InterviewRoomAccess.Evaluate(
            CompanyUser(CandidateAccountId, interview.TenantId), Facts(interview), StartsAtUtc).HasAccess);
    }

    [Theory]
    [InlineData(InterviewRoomRole.Candidate)]
    [InlineData(InterviewRoomRole.Interviewer)]
    public void should_refuse_a_participant_whose_account_is_no_longer_active(InterviewRoomRole role)
    {
        var interview = NewInterview();
        var caller = role == InterviewRoomRole.Candidate
            ? Candidate(CandidateAccountId)
            : CompanyUser(InterviewerId, interview.TenantId);

        var decision = InterviewRoomAccess.Evaluate(
            caller, Facts(interview, isCallerActive: false), StartsAtUtc);

        Assert.False(decision.HasAccess);
    }

    [Fact]
    public void should_refuse_everyone_for_a_phone_screen()
    {
        var interview = NewInterview(InterviewType.PhoneScreen);
        var facts = Facts(interview);

        Assert.False(InterviewRoomAccess.Evaluate(Candidate(CandidateAccountId), facts, StartsAtUtc).HasAccess);
        Assert.False(InterviewRoomAccess.Evaluate(
            CompanyUser(InterviewerId, interview.TenantId), facts, StartsAtUtc).HasAccess);
    }

    [Fact]
    public void should_open_the_room_exactly_at_the_lead_time()
    {
        var interview = NewInterview();
        var facts = Facts(interview);

        Assert.Equal(InterviewRoomState.TooEarly, StateAt(facts, interview.RoomOpensAtUtc.AddTicks(-1)));
        Assert.Equal(InterviewRoomState.Open, StateAt(facts, interview.RoomOpensAtUtc));
    }

    [Fact]
    public void should_keep_the_room_open_until_the_grace_period_ends()
    {
        var interview = NewInterview();
        var facts = Facts(interview);

        Assert.Equal(InterviewRoomState.Open, StateAt(facts, interview.RoomClosesAtUtc));
        Assert.Equal(InterviewRoomState.Ended, StateAt(facts, interview.RoomClosesAtUtc.AddTicks(1)));
    }

    [Fact]
    public void should_close_the_room_of_a_cancelled_interview()
    {
        var interview = NewInterview();
        interview.Cancel(InterviewCancellationReason.Other, note: null, StartsAtUtc.AddMinutes(-30));

        Assert.Equal(InterviewRoomState.Unavailable, StateAt(Facts(interview), StartsAtUtc));
    }

    [Fact]
    public void should_close_the_room_of_a_completed_interview_even_inside_the_window()
    {
        var interview = NewInterview();
        interview.Complete(StartsAtUtc.AddMinutes(20));

        Assert.Equal(InterviewRoomState.Unavailable, StateAt(Facts(interview), StartsAtUtc.AddMinutes(25)));
    }

    [Fact]
    public void should_let_someone_already_in_stay_after_joining_ends_until_the_stay_limit()
    {
        var interview = NewInterview();
        var facts = Facts(interview);
        var afterJoiningEnds = interview.RoomClosesAtUtc.AddTicks(1);

        Assert.Equal(InterviewRoomState.Ended, StateAt(facts, afterJoiningEnds));
        Assert.True(CanStayAt(facts, afterJoiningEnds));
        Assert.True(CanStayAt(facts, interview.RoomStayUntilUtc));
        Assert.False(CanStayAt(facts, interview.RoomStayUntilUtc.AddTicks(1)));
    }

    [Fact]
    public void should_let_nobody_stay_before_the_room_opens()
    {
        var interview = NewInterview();
        var facts = Facts(interview);

        Assert.False(CanStayAt(facts, interview.RoomOpensAtUtc.AddTicks(-1)));
        Assert.True(CanStayAt(facts, interview.RoomOpensAtUtc));
    }

    [Fact]
    public void should_let_only_participants_stay()
    {
        var facts = Facts(NewInterview());

        Assert.False(InterviewRoomAccess.Evaluate(Candidate(Guid.NewGuid()), facts, StartsAtUtc).CanStay);
    }

    [Fact]
    public void should_let_nobody_stay_once_the_interview_is_completed()
    {
        var interview = NewInterview();
        interview.Complete(StartsAtUtc.AddMinutes(20));

        Assert.False(CanStayAt(Facts(interview), StartsAtUtc.AddMinutes(25)));
    }

    [Fact]
    public void should_let_nobody_in_or_stay_once_the_call_was_ended_for_everyone()
    {
        // Checked at the very moment of ending: the room's close time equals the clock then.
        var interview = NewInterview();
        interview.EndRoom(StartsAtUtc);
        var facts = Facts(interview);

        foreach (var caller in new[] { Candidate(CandidateAccountId), CompanyUser(InterviewerId, interview.TenantId) })
        {
            var decision = InterviewRoomAccess.Evaluate(caller, facts, StartsAtUtc);
            Assert.True(decision.HasAccess);
            Assert.Equal(InterviewRoomState.Ended, decision.State);
            Assert.False(decision.CanStay);
        }
    }

    [Fact]
    public void should_let_only_interviewers_end_the_call_for_everyone()
    {
        Assert.True(InterviewRoomAccess.CanEndForEveryone(CompanyUser(InterviewerId, Guid.NewGuid())));
        Assert.False(InterviewRoomAccess.CanEndForEveryone(Candidate(CandidateAccountId)));
    }

    [Fact]
    public void should_keep_a_passed_check_good_for_the_access_lifetime()
    {
        var interview = NewInterview();

        Assert.Equal(
            StartsAtUtc + InterviewRoomAccess.AccessLifetime,
            InterviewRoomAccess.AccessExpiresAtUtc(interview, StartsAtUtc));
    }

    [Fact]
    public void should_never_let_access_run_past_the_stay_limit()
    {
        var interview = NewInterview();
        var shortlyBeforeTheLimit = interview.RoomStayUntilUtc.AddMinutes(-1);

        Assert.Equal(
            interview.RoomStayUntilUtc,
            InterviewRoomAccess.AccessExpiresAtUtc(interview, shortlyBeforeTheLimit));
    }

    // Booked a day ahead, so the minimum lead time is met.
    private static Interview NewInterview(InterviewType type = InterviewType.Technical) =>
        Interview.Schedule(Guid.NewGuid(), type, StartsAtUtc, 30, [InterviewerId], nowUtc: StartsAtUtc.AddDays(-1));

    private static InterviewRoomFacts Facts(Interview interview, bool isCallerActive = true) =>
        Facts(interview, CandidateAccountId, isCallerActive);

    private static InterviewRoomFacts Facts(Interview interview, Guid? candidateAccountId, bool isCallerActive = true) =>
        new(interview,
            new ApplicationForScheduling(
                interview.ApplicationId, IsActive: true, Guid.NewGuid(), "Staff Engineer", Guid.NewGuid(),
                candidateAccountId, "candidate@acme.test", "Cand"),
            isCallerActive, "Selin Kaya");

    private static InterviewRoomState StateAt(InterviewRoomFacts facts, DateTime nowUtc) =>
        InterviewRoomAccess.Evaluate(Candidate(CandidateAccountId), facts, nowUtc).State;

    private static bool CanStayAt(InterviewRoomFacts facts, DateTime nowUtc) =>
        InterviewRoomAccess.Evaluate(Candidate(CandidateAccountId), facts, nowUtc).CanStay;

    private static InterviewRoomCaller Candidate(Guid accountId) =>
        new(InterviewRoomRole.Candidate, accountId, TenantId: null);

    private static InterviewRoomCaller CompanyUser(Guid userId, Guid? tenantId) =>
        new(InterviewRoomRole.Interviewer, userId, tenantId);
}
