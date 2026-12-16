namespace Ats.Shared.Kernel;

// Shared by job postings and company profiles. The order is the order pages list them in. Removing one
// needs a migration that strips it from the jobs and companies that have it.
public enum Benefit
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
