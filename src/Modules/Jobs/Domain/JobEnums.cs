namespace Ats.Modules.Jobs.Domain;

public enum EmploymentType { FullTime, PartTime, Contract, Internship }

public enum ExperienceLevel { Junior, Mid, Senior, Lead }

public enum JobStatus { Draft, Published, Closed, Archived }

// Expired is set by the system when the publication period runs out; a company picks one of the others.
public enum JobCloseReason { Filled, Cancelled, Expired }

public enum WorkArrangement { Remote, Hybrid, OnSite }

// The order is the order the job page lists them in. Removing one needs a migration that strips it from
// the jobs that have it.
public enum JobBenefit
{
    PrivateHealthInsurance,
    LifeInsurance,
    PrivatePension,
    MentalHealthSupport,
    MealCard,
    Cafeteria,
    TransportationSupport,
    BirthdayLeave,
    ExtraParentalLeave,
    ExtraAnnualLeave,
    FlexibleHours,
    HomeOfficeAllowance,
    LearningBudget,
    GymMembership,
    ChildcareSupport,
    Bonus,
    StockOptions,
}
