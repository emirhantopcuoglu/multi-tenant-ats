namespace Ats.Modules.Tenants.Domain;

// Stored as names, so new values can go anywhere in the list. Removing one needs a migration that
// clears it from the companies that have it.
public enum CompanySector
{
    Technology,
    FinanceAndBanking,
    ECommerceAndRetail,
    Healthcare,
    Education,
    Manufacturing,
    Energy,
    Telecommunications,
    MediaAndAdvertising,
    LogisticsAndTransportation,
    TourismAndHospitality,
    ConstructionAndRealEstate,
    FoodAndBeverage,
    Automotive,
    Consulting,
    Gaming,
    PublicAndNonProfit,
    Other,
}

// Ranges, not an exact head count: companies rarely know it and it changes every month.
public enum EmployeeCountRange
{
    From1To10,
    From11To50,
    From51To200,
    From201To500,
    Over500,
}
