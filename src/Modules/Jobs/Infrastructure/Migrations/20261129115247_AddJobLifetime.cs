using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ats.Modules.Jobs.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddJobLifetime : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CloseReason",
                schema: "jobs",
                table: "Jobs",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ExpiresAtUtc",
                schema: "jobs",
                table: "Jobs",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "RepublishedAtUtc",
                schema: "jobs",
                table: "Jobs",
                type: "timestamp with time zone",
                nullable: true);

            // Jobs already open get a full period from this release instead of expiring on the spot.
            migrationBuilder.Sql(
                "UPDATE jobs.\"Jobs\" SET \"ExpiresAtUtc\" = now() + interval '30 days' WHERE \"Status\" = 'Published';");

            // Archived while open, before archiving closed the job. The last change is never earlier than
            // the archiving, so their applications are erased a little late, never early.
            migrationBuilder.Sql(
                "UPDATE jobs.\"Jobs\" SET \"ClosedAtUtc\" = COALESCE(\"ModifiedAtUtc\", \"PublishedAtUtc\") " +
                "WHERE \"Status\" = 'Archived' AND \"ClosedAtUtc\" IS NULL AND \"PublishedAtUtc\" IS NOT NULL;");

            migrationBuilder.CreateIndex(
                name: "IX_Jobs_ExpiresAtUtc",
                schema: "jobs",
                table: "Jobs",
                column: "ExpiresAtUtc",
                filter: "\"Status\" = 'Published'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Jobs_ExpiresAtUtc",
                schema: "jobs",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "CloseReason",
                schema: "jobs",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "ExpiresAtUtc",
                schema: "jobs",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "RepublishedAtUtc",
                schema: "jobs",
                table: "Jobs");
        }
    }
}
