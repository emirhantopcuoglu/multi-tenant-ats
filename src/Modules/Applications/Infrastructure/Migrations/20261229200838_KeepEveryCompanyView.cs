using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ats.Modules.Applications.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class KeepEveryCompanyView : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime[]>(
                name: "CvDownloadsAtUtc",
                schema: "applications",
                table: "Applications",
                type: "timestamp with time zone[]",
                nullable: false,
                defaultValue: new DateTime[0]);

            migrationBuilder.AddColumn<DateTime[]>(
                name: "ProfileViewsAtUtc",
                schema: "applications",
                table: "Applications",
                type: "timestamp with time zone[]",
                nullable: false,
                defaultValue: new DateTime[0]);

            // Only the first and the last time were kept until now. Within a minute they are the same view.
            migrationBuilder.Sql(
                """
                UPDATE applications."Applications"
                SET "CvDownloadsAtUtc" = CASE
                        WHEN "LastCvDownloadedAtUtc" > "FirstCvDownloadedAtUtc" + interval '1 minute'
                            THEN ARRAY["FirstCvDownloadedAtUtc", "LastCvDownloadedAtUtc"]
                        ELSE array_remove(ARRAY["FirstCvDownloadedAtUtc"], NULL) END,
                    "ProfileViewsAtUtc" = CASE
                        WHEN "LastProfileViewedAtUtc" > "FirstProfileViewedAtUtc" + interval '1 minute'
                            THEN ARRAY["FirstProfileViewedAtUtc", "LastProfileViewedAtUtc"]
                        ELSE array_remove(ARRAY["FirstProfileViewedAtUtc"], NULL) END;
                """);

            migrationBuilder.DropColumn(
                name: "CvDownloadDayCount",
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

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "CvDownloadDayCount",
                schema: "applications",
                table: "Applications",
                type: "integer",
                nullable: false,
                defaultValue: 0);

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

            migrationBuilder.Sql(
                """
                UPDATE applications."Applications"
                SET "CvDownloadDayCount" = (SELECT count(DISTINCT (at AT TIME ZONE 'UTC')::date) FROM unnest("CvDownloadsAtUtc") AS at),
                    "LastCvDownloadedAtUtc" = (SELECT max(at) FROM unnest("CvDownloadsAtUtc") AS at),
                    "ProfileViewDayCount" = (SELECT count(DISTINCT (at AT TIME ZONE 'UTC')::date) FROM unnest("ProfileViewsAtUtc") AS at),
                    "LastProfileViewedAtUtc" = (SELECT max(at) FROM unnest("ProfileViewsAtUtc") AS at);
                """);

            migrationBuilder.DropColumn(
                name: "CvDownloadsAtUtc",
                schema: "applications",
                table: "Applications");

            migrationBuilder.DropColumn(
                name: "ProfileViewsAtUtc",
                schema: "applications",
                table: "Applications");
        }
    }
}
