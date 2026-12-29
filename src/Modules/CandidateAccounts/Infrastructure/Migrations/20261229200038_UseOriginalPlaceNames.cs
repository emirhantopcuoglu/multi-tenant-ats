using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ats.Modules.CandidateAccounts.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class UseOriginalPlaceNames : Migration
    {
        private const string RenamedCities = """
            (VALUES
                    ('Turkey', 'Adiyaman', 'Adıyaman'), ('Turkey', 'Agri', 'Ağrı'), ('Turkey', 'Aydin', 'Aydın'),
                    ('Turkey', 'Balikesir', 'Balıkesir'), ('Turkey', 'Bingol', 'Bingöl'), ('Turkey', 'Canakkale', 'Çanakkale'),
                    ('Turkey', 'Cankiri', 'Çankırı'), ('Turkey', 'Corum', 'Çorum'), ('Turkey', 'Diyarbakir', 'Diyarbakır'),
                    ('Turkey', 'Elazig', 'Elazığ'), ('Turkey', 'Eskisehir', 'Eskişehir'), ('Turkey', 'Gumushane', 'Gümüşhane'),
                    ('Turkey', 'Istanbul', 'İstanbul'), ('Turkey', 'Izmir', 'İzmir'), ('Turkey', 'Kirklareli', 'Kırklareli'),
                    ('Turkey', 'Kirsehir', 'Kırşehir'), ('Turkey', 'Kutahya', 'Kütahya'), ('Turkey', 'Kahramanmaras', 'Kahramanmaraş'),
                    ('Turkey', 'Mugla', 'Muğla'), ('Turkey', 'Mus', 'Muş'), ('Turkey', 'Nevsehir', 'Nevşehir'),
                    ('Turkey', 'Nigde', 'Niğde'), ('Turkey', 'Tekirdag', 'Tekirdağ'), ('Turkey', 'Sanliurfa', 'Şanlıurfa'),
                    ('Turkey', 'Usak', 'Uşak'), ('Turkey', 'Kirikkale', 'Kırıkkale'), ('Turkey', 'Sirnak', 'Şırnak'),
                    ('Turkey', 'Bartin', 'Bartın'), ('Turkey', 'Igdir', 'Iğdır'), ('Turkey', 'Karabuk', 'Karabük'),
                    ('Turkey', 'Duzce', 'Düzce'), ('Germany', 'Munich', 'München'), ('Germany', 'Cologne', 'Köln'),
                    ('Germany', 'Dusseldorf', 'Düsseldorf'), ('Spain', 'Seville', 'Sevilla'), ('Spain', 'Malaga', 'Málaga'),
                    ('Netherlands', 'The Hague', 'Den Haag'), ('Turkey', 'Hakkari', 'Hakkâri')
            ) AS renamed("Country", "OldName", "NewName")
            """;

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Cities first: they are matched together with the old country name.
            migrationBuilder.Sql($"""
                UPDATE candidate_accounts."CandidateAccounts" AS place SET "City" = renamed."NewName"
                FROM {RenamedCities}
                WHERE place."Country" = renamed."Country" AND place."City" = renamed."OldName";
                """);
            migrationBuilder.Sql("""UPDATE candidate_accounts."CandidateAccounts" SET "Country" = 'Türkiye' WHERE "Country" = 'Turkey';""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""UPDATE candidate_accounts."CandidateAccounts" SET "Country" = 'Turkey' WHERE "Country" = 'Türkiye';""");
            migrationBuilder.Sql($"""
                UPDATE candidate_accounts."CandidateAccounts" AS place SET "City" = renamed."OldName"
                FROM {RenamedCities}
                WHERE place."Country" = renamed."Country" AND place."City" = renamed."NewName";
                """);
        }
    }
}
