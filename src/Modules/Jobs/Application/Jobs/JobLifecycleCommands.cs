using Ats.Modules.Jobs.Domain;
using Ats.Shared.Kernel;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Jobs.Application.Jobs;

public static class JobErrors
{
    public static readonly Error NotFound = new("job.not_found", "Job not found.");

    public static Error InvalidOperation(string message) =>
        new("job.invalid_operation", message);
}

public sealed record PublishJobCommand(Guid JobId) : ICommand<bool>;

public sealed class PublishJobValidator : AbstractValidator<PublishJobCommand>
{
    public PublishJobValidator() => RuleFor(x => x.JobId).NotEmpty();
}

public sealed class PublishJobHandler : ICommandHandler<PublishJobCommand, bool>
{
    private readonly IJobsDbContext _db;
    public PublishJobHandler(IJobsDbContext db) => _db = db;

    public async Task<Result<bool>> Handle(PublishJobCommand command, CancellationToken ct)
    {
        var job = await _db.Jobs.FirstOrDefaultAsync(j => j.Id == command.JobId, ct);
        if (job is null)
            return Result.Failure<bool>(JobErrors.NotFound);

        try { job.Publish(); }
        catch (InvalidOperationException ex)
        {
            return Result.Failure<bool>(JobErrors.InvalidOperation(ex.Message));
        }

        await _db.SaveChangesAsync(ct);
        return Result.Success(true);
    }
}

// Nullable so a request without a reason fails validation instead of binding to the first value.
public sealed record CloseJobCommand(Guid JobId, JobCloseReason? Reason) : ICommand<bool>;

public sealed class CloseJobValidator : AbstractValidator<CloseJobCommand>
{
    public CloseJobValidator()
    {
        RuleFor(x => x.JobId).NotEmpty();
        RuleFor(x => x.Reason)
            .NotNull()
            .IsInEnum()
            .NotEqual(JobCloseReason.Expired)
            .WithMessage("Reason must be Filled or Cancelled.");
    }
}

public sealed class CloseJobHandler : ICommandHandler<CloseJobCommand, bool>
{
    private readonly IJobsDbContext _db;
    public CloseJobHandler(IJobsDbContext db) => _db = db;

    public async Task<Result<bool>> Handle(CloseJobCommand command, CancellationToken ct)
    {
        var job = await _db.Jobs.FirstOrDefaultAsync(j => j.Id == command.JobId, ct);
        if (job is null)
            return Result.Failure<bool>(JobErrors.NotFound);

        try { job.Close(command.Reason!.Value); }
        catch (InvalidOperationException ex)
        {
            return Result.Failure<bool>(JobErrors.InvalidOperation(ex.Message));
        }

        await _db.SaveChangesAsync(ct);
        return Result.Success(true);
    }
}

public sealed record RepublishJobCommand(Guid JobId) : ICommand<bool>;

public sealed class RepublishJobValidator : AbstractValidator<RepublishJobCommand>
{
    public RepublishJobValidator() => RuleFor(x => x.JobId).NotEmpty();
}

public sealed class RepublishJobHandler : ICommandHandler<RepublishJobCommand, bool>
{
    private readonly IJobsDbContext _db;
    public RepublishJobHandler(IJobsDbContext db) => _db = db;

    public async Task<Result<bool>> Handle(RepublishJobCommand command, CancellationToken ct)
    {
        var job = await _db.Jobs.FirstOrDefaultAsync(j => j.Id == command.JobId, ct);
        if (job is null)
            return Result.Failure<bool>(JobErrors.NotFound);

        try { job.Republish(); }
        catch (InvalidOperationException ex)
        {
            return Result.Failure<bool>(JobErrors.InvalidOperation(ex.Message));
        }

        await _db.SaveChangesAsync(ct);
        return Result.Success(true);
    }
}

public sealed record ArchiveJobCommand(Guid JobId) : ICommand<bool>;

public sealed class ArchiveJobValidator : AbstractValidator<ArchiveJobCommand>
{
    public ArchiveJobValidator() => RuleFor(x => x.JobId).NotEmpty();
}

public sealed class ArchiveJobHandler : ICommandHandler<ArchiveJobCommand, bool>
{
    private readonly IJobsDbContext _db;
    public ArchiveJobHandler(IJobsDbContext db) => _db = db;

    public async Task<Result<bool>> Handle(ArchiveJobCommand command, CancellationToken ct)
    {
        var job = await _db.Jobs.FirstOrDefaultAsync(j => j.Id == command.JobId, ct);
        if (job is null)
            return Result.Failure<bool>(JobErrors.NotFound);

        try { job.Archive(); }
        catch (InvalidOperationException ex)
        {
            return Result.Failure<bool>(JobErrors.InvalidOperation(ex.Message));
        }

        await _db.SaveChangesAsync(ct);
        return Result.Success(true);
    }
}

public sealed record UpdateJobCommand(
    Guid JobId,
    string Title,
    string Description,
    string Department,
    string City,
    string? Country,
    EmploymentType EmploymentType,
    ExperienceLevel ExperienceLevel,
    WorkArrangement WorkArrangement,
    decimal? SalaryMin,
    decimal? SalaryMax,
    string? SalaryCurrency,
    uint Version,
    // Null leaves them as they are; an empty list removes them all.
    IReadOnlyList<JobBenefit>? Benefits = null) : ICommand<bool>;

public sealed class UpdateJobValidator : AbstractValidator<UpdateJobCommand>
{
    public UpdateJobValidator()
    {
        RuleFor(x => x.JobId).NotEmpty();
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Description).NotEmpty();
        RuleFor(x => x.Country)
            .Must(country => country is not null && SupportedCountries.All.Contains(country))
            .WithMessage($"Country must be one of: {string.Join(", ", SupportedCountries.All)}.");
        RuleFor(x => x.City)
            .Must((command, city) =>
                command.Country is not null &&
                SupportedCountries.CitiesByCountry.TryGetValue(command.Country, out var cities) &&
                cities.Contains(city))
            .WithMessage("City must be a valid city for the selected country.");
        RuleFor(x => x.SalaryCurrency)
            .Must(currency => currency is not null && SupportedCurrencies.All.Contains(currency.ToUpperInvariant()))
            .When(x => x.SalaryMin.HasValue || x.SalaryMax.HasValue)
            .WithMessage($"Currency must be one of: {string.Join(", ", SupportedCurrencies.All)}.");
        RuleForEach(x => x.Benefits).IsInEnum();
    }
}

public sealed class UpdateJobHandler : ICommandHandler<UpdateJobCommand, bool>
{
    private readonly IJobsDbContext _db;
    public UpdateJobHandler(IJobsDbContext db) => _db = db;

    public async Task<Result<bool>> Handle(UpdateJobCommand command, CancellationToken ct)
    {
        var job = await _db.Jobs.FirstOrDefaultAsync(j => j.Id == command.JobId, ct);
        if (job is null)
            return Result.Failure<bool>(JobErrors.NotFound);

        // Saves only if the row is still the version the form loaded, otherwise it's a 409.
        _db.Entry(job).Property(j => j.Version).OriginalValue = command.Version;

        SalaryRange? salary = null;
        if (command.SalaryMin.HasValue && command.SalaryMax.HasValue && command.SalaryCurrency is not null)
            salary = new SalaryRange(command.SalaryMin.Value, command.SalaryMax.Value, command.SalaryCurrency);

        try
        {
            job.UpdateDetails(
                command.Title, command.Description, command.Department, command.City, command.Country,
                command.EmploymentType, command.ExperienceLevel, command.WorkArrangement, salary);
            if (command.Benefits is not null)
                job.ReplaceBenefits(command.Benefits);
        }
        catch (InvalidOperationException ex)
        {
            return Result.Failure<bool>(JobErrors.InvalidOperation(ex.Message));
        }

        await _db.SaveChangesAsync(ct);
        return Result.Success(true);
    }
}
