using Ats.Modules.Jobs.Domain;

namespace Ats.UnitTests.Jobs;

public class JobLifecycleTests
{
    private static Job CreateDraft() =>
        Job.Create(
            "Senior Developer", "Build things", "Engineering", "Remote", country: null,
            EmploymentType.FullTime, ExperienceLevel.Senior, WorkArrangement.Remote,
            salaryRange: null, createdBy: Guid.NewGuid());

    private static Job CreatePublished()
    {
        var job = CreateDraft();
        job.Publish();
        return job;
    }

    private static Job CreateExpired()
    {
        var job = CreatePublished();
        job.Expire(job.ExpiresAtUtc!.Value);
        return job;
    }

    [Fact]
    public void Create_should_start_in_draft_status()
    {
        var job = CreateDraft();

        Assert.Equal(JobStatus.Draft, job.Status);
    }

    [Fact]
    public void Create_should_throw_when_title_is_blank()
    {
        var act = () => Job.Create(
            "   ", "desc", "Eng", "Remote", null,
            EmploymentType.FullTime, ExperienceLevel.Senior, WorkArrangement.Remote, null, Guid.NewGuid());

        Assert.Throws<ArgumentException>(act);
    }

    [Fact]
    public void Publish_should_move_draft_to_published_and_stamp_time()
    {
        var job = CreateDraft();

        job.Publish();

        Assert.Equal(JobStatus.Published, job.Status);
        Assert.NotNull(job.PublishedAtUtc);
    }

    [Fact]
    public void Publish_should_open_the_job_for_the_publication_period()
    {
        var job = CreateDraft();

        job.Publish();

        Assert.Equal(job.PublishedAtUtc!.Value.AddDays(Job.PublicationDays), job.ExpiresAtUtc);
    }

    [Fact]
    public void Publish_should_throw_when_job_is_not_draft()
    {
        var job = CreateDraft();
        job.Publish();

        Assert.Throws<InvalidOperationException>(() => job.Publish());
    }

    [Fact]
    public void Close_should_move_published_to_closed()
    {
        var job = CreateDraft();
        job.Publish();

        job.Close(JobCloseReason.Filled);

        Assert.Equal(JobStatus.Closed, job.Status);
        Assert.NotNull(job.ClosedAtUtc);
        Assert.Equal(JobCloseReason.Filled, job.CloseReason);
    }

    [Fact]
    public void Close_should_throw_when_job_is_not_published()
    {
        var job = CreateDraft();

        Assert.Throws<InvalidOperationException>(() => job.Close(JobCloseReason.Cancelled));
    }

    // Expired would make a manual close look like a lapsed one, and offer the one-time republish.
    [Fact]
    public void Close_should_not_accept_expired_as_a_reason()
    {
        var job = CreatePublished();

        Assert.Throws<InvalidOperationException>(() => job.Close(JobCloseReason.Expired));
        Assert.Equal(JobStatus.Published, job.Status);
    }

    [Fact]
    public void Expire_should_refuse_a_job_whose_period_has_not_run_out()
    {
        var job = CreatePublished();

        Assert.Throws<InvalidOperationException>(() => job.Expire(job.ExpiresAtUtc!.Value.AddMinutes(-1)));
    }

    // The retention period of the job's open applications starts at the closing, not when the job ran.
    [Fact]
    public void Expire_should_close_the_job_as_of_its_expiry_time()
    {
        var job = CreatePublished();
        var expiresAtUtc = job.ExpiresAtUtc!.Value;

        job.Expire(expiresAtUtc.AddHours(1));

        Assert.Equal(JobStatus.Closed, job.Status);
        Assert.Equal(JobCloseReason.Expired, job.CloseReason);
        Assert.Equal(expiresAtUtc, job.ClosedAtUtc);
        Assert.True(job.CanBeRepublished);
    }

    [Fact]
    public void Republish_should_open_an_expired_job_for_another_period()
    {
        var job = CreateExpired();

        job.Republish();

        Assert.Equal(JobStatus.Published, job.Status);
        Assert.Null(job.ClosedAtUtc);
        Assert.Null(job.CloseReason);
        Assert.Equal(job.PublishedAtUtc!.Value.AddDays(Job.PublicationDays), job.ExpiresAtUtc);
        Assert.False(job.CanBeRepublished);
    }

    [Fact]
    public void Republish_should_be_allowed_only_once()
    {
        var job = CreateExpired();
        job.Republish();
        job.Expire(job.ExpiresAtUtc!.Value);

        Assert.False(job.CanBeRepublished);
        Assert.Throws<InvalidOperationException>(() => job.Republish());
    }

    [Fact]
    public void Republish_should_refuse_a_job_the_company_closed()
    {
        var job = CreatePublished();
        job.Close(JobCloseReason.Filled);

        Assert.False(job.CanBeRepublished);
        Assert.Throws<InvalidOperationException>(() => job.Republish());
    }

    // Otherwise the applications of a job archived while open would never reach their retention period.
    [Fact]
    public void Archive_should_close_an_open_job()
    {
        var job = CreatePublished();

        job.Archive();

        Assert.NotNull(job.ClosedAtUtc);
    }

    [Fact]
    public void Archive_should_leave_a_draft_without_a_closing_date()
    {
        var job = CreateDraft();

        job.Archive();

        Assert.Null(job.ClosedAtUtc);
    }

    [Fact]
    public void Archive_should_set_archived_status()
    {
        var job = CreateDraft();

        job.Archive();

        Assert.Equal(JobStatus.Archived, job.Status);
    }

    [Fact]
    public void Archive_should_throw_when_already_archived()
    {
        var job = CreateDraft();
        job.Archive();

        Assert.Throws<InvalidOperationException>(() => job.Archive());
    }

    [Fact]
    public void UpdateDetails_should_throw_when_job_is_archived()
    {
        var job = CreateDraft();
        job.Archive();

        var act = () => job.UpdateDetails(
            "New title", "desc", "Eng", "Remote", null,
            EmploymentType.FullTime, ExperienceLevel.Senior, WorkArrangement.Remote, null);

        Assert.Throws<InvalidOperationException>(act);
    }
}
