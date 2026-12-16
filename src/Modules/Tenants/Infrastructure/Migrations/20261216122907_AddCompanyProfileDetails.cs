using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ats.Modules.Tenants.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddCompanyProfileDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string[]>(
                name: "Benefits",
                schema: "tenants",
                table: "Tenants",
                type: "text[]",
                nullable: false,
                defaultValue: new string[0]);

            migrationBuilder.AddColumn<string>(
                name: "EmployeeCount",
                schema: "tenants",
                table: "Tenants",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "FoundedYear",
                schema: "tenants",
                table: "Tenants",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GitHubUrl",
                schema: "tenants",
                table: "Tenants",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "InstagramUrl",
                schema: "tenants",
                table: "Tenants",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LinkedInUrl",
                schema: "tenants",
                table: "Tenants",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Sector",
                schema: "tenants",
                table: "Tenants",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "XUrl",
                schema: "tenants",
                table: "Tenants",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Benefits",
                schema: "tenants",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "EmployeeCount",
                schema: "tenants",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "FoundedYear",
                schema: "tenants",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "GitHubUrl",
                schema: "tenants",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "InstagramUrl",
                schema: "tenants",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "LinkedInUrl",
                schema: "tenants",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "Sector",
                schema: "tenants",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "XUrl",
                schema: "tenants",
                table: "Tenants");
        }
    }
}
