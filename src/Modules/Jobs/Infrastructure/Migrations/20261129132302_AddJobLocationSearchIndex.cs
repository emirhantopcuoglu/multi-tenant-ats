using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ats.Modules.Jobs.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddJobLocationSearchIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Trigram indexes for the feed's location filter, lower("City") or lower("Country") LIKE '%term%'.
            // Postgres combines the two with a BitmapOr. Plain SQL for the same reason as the title index.
            migrationBuilder.Sql("""CREATE INDEX "IX_Jobs_LowerCity_Trgm" ON jobs."Jobs" USING gin (lower("City") gin_trgm_ops);""");
            migrationBuilder.Sql("""CREATE INDEX "IX_Jobs_LowerCountry_Trgm" ON jobs."Jobs" USING gin (lower("Country") gin_trgm_ops);""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""DROP INDEX jobs."IX_Jobs_LowerCountry_Trgm";""");
            migrationBuilder.Sql("""DROP INDEX jobs."IX_Jobs_LowerCity_Trgm";""");
        }
    }
}
