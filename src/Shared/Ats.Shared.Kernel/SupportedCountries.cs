namespace Ats.Shared.Kernel;

// Used by Jobs and CandidateAccounts. Plain strings: only input is restricted, not stored data.
// Names are the original ones (İstanbul, München), in every language of the UI.
// Hand-maintained because the common country/city package is GPL-3.0.
public static class SupportedCountries
{
    public const string Turkiye = "Türkiye";
    public const string UnitedStates = "United States";
    public const string UnitedKingdom = "United Kingdom";
    public const string Germany = "Germany";
    public const string France = "France";
    public const string Netherlands = "Netherlands";
    public const string Spain = "Spain";

    public static readonly IReadOnlyList<string> All =
        [Turkiye, UnitedStates, UnitedKingdom, Germany, France, Netherlands, Spain];

    // Türkiye has all 81 provinces; other countries list major cities only.
    public static readonly IReadOnlyDictionary<string, IReadOnlyList<string>> CitiesByCountry =
        new Dictionary<string, IReadOnlyList<string>>
        {
            [Turkiye] =
            [
                "Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Amasya", "Ankara", "Antalya", "Artvin",
                "Aydın", "Balıkesir", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa",
                "Çanakkale", "Çankırı", "Çorum", "Denizli", "Diyarbakır", "Edirne", "Elazığ", "Erzincan",
                "Erzurum", "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkâri", "Hatay", "Isparta",
                "Mersin", "İstanbul", "İzmir", "Kars", "Kastamonu", "Kayseri", "Kırklareli", "Kırşehir",
                "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Kahramanmaraş", "Mardin", "Muğla",
                "Muş", "Nevşehir", "Niğde", "Ordu", "Rize", "Sakarya", "Samsun", "Siirt", "Sinop", "Sivas",
                "Tekirdağ", "Tokat", "Trabzon", "Tunceli", "Şanlıurfa", "Uşak", "Van", "Yozgat",
                "Zonguldak", "Aksaray", "Bayburt", "Karaman", "Kırıkkale", "Batman", "Şırnak", "Bartın",
                "Ardahan", "Iğdır", "Yalova", "Karabük", "Kilis", "Osmaniye", "Düzce",
            ],
            [UnitedStates] =
            [
                "New York", "Los Angeles", "Chicago", "Houston", "Phoenix", "San Antonio", "San Diego",
                "Dallas", "Austin", "San Francisco", "Seattle", "Denver", "Boston", "Miami", "Atlanta",
                "Washington", "Portland",
            ],
            [UnitedKingdom] =
            [
                "London", "Manchester", "Birmingham", "Edinburgh", "Glasgow", "Liverpool", "Bristol",
                "Leeds", "Sheffield", "Newcastle", "Cardiff", "Belfast",
            ],
            [Germany] =
            [
                "Berlin", "München", "Hamburg", "Frankfurt", "Köln", "Stuttgart", "Düsseldorf",
                "Leipzig", "Dortmund", "Essen",
            ],
            [France] =
            [
                "Paris", "Marseille", "Lyon", "Toulouse", "Nice", "Nantes", "Strasbourg", "Montpellier",
                "Bordeaux", "Lille",
            ],
            [Netherlands] =
            [
                "Amsterdam", "Rotterdam", "Den Haag", "Utrecht", "Eindhoven", "Groningen",
            ],
            [Spain] =
            [
                "Madrid", "Barcelona", "Valencia", "Sevilla", "Zaragoza", "Málaga", "Bilbao",
            ],
        };
}
