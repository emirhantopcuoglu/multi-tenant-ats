using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ats.Modules.Jobs.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class DropJobLocationSearchIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // The feed now matches the country and cities exactly, which these text search indexes can't serve.
            migrationBuilder.Sql("""DROP INDEX jobs."IX_Jobs_LowerCountry_Trgm";""");
            migrationBuilder.Sql("""DROP INDEX jobs."IX_Jobs_LowerCity_Trgm";""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""CREATE INDEX "IX_Jobs_LowerCity_Trgm" ON jobs."Jobs" USING gin (lower("City") gin_trgm_ops);""");
            migrationBuilder.Sql("""CREATE INDEX "IX_Jobs_LowerCountry_Trgm" ON jobs."Jobs" USING gin (lower("Country") gin_trgm_ops);""");
        }
    }
}
