using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ats.Modules.Applications.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddCompanyInterestTallies : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "CvDownloadDayCount",
                schema: "applications",
                table: "Applications",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastCompanyActivityAtUtc",
                schema: "applications",
                table: "Applications",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastCvDownloadedAtUtc",
                schema: "applications",
                table: "Applications",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastProfileViewedAtUtc",
                schema: "applications",
                table: "Applications",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ProfileViewDayCount",
                schema: "applications",
                table: "Applications",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            // Only the first download and view were kept until now, so each counts as one day. On an
            // active application every change so far came from the company; on a closed one only a
            // rejection or hire did.
            migrationBuilder.Sql(
                """
                UPDATE applications."Applications"
                SET "CvDownloadDayCount" = CASE WHEN "FirstCvDownloadedAtUtc" IS NULL THEN 0 ELSE 1 END,
                    "LastCvDownloadedAtUtc" = "FirstCvDownloadedAtUtc",
                    "ProfileViewDayCount" = CASE WHEN "FirstProfileViewedAtUtc" IS NULL THEN 0 ELSE 1 END,
                    "LastProfileViewedAtUtc" = "FirstProfileViewedAtUtc",
                    "LastCompanyActivityAtUtc" = GREATEST(
                        "FirstViewedAtUtc",
                        "FirstCvDownloadedAtUtc",
                        "FirstProfileViewedAtUtc",
                        CASE WHEN "Status" = 'Active' THEN "ModifiedAtUtc" END,
                        CASE WHEN "Status" IN ('Rejected', 'Hired') THEN "ClosedAtUtc" END);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CvDownloadDayCount",
                schema: "applications",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "LastCompanyActivityAtUtc",
                schema: "applications",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "LastCvDownloadedAtUtc",
                schema: "applications",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "LastProfileViewedAtUtc",
                schema: "applications",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "ProfileViewDayCount",
                schema: "applications",
                table: "Applications");
        }
    }
}
