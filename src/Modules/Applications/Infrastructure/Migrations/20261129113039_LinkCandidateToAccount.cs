using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Ats.Modules.Applications.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class LinkCandidateToAccount : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Candidates_TenantId_Email",
                schema: "applications",
                table: "Candidates");

            migrationBuilder.AddColumn<Guid>(
                name: "CandidateAccountId",
                schema: "applications",
                table: "Candidates",
                type: "uuid",
                nullable: true);

            // Each account gets the row of its latest application in the tenant. Erased rows stay
            // unlinked, and so does a row shared by two accounts for every account but one.
            migrationBuilder.Sql(
                """
                UPDATE applications."Candidates" AS c
                SET "CandidateAccountId" = latest."CandidateAccountId"
                FROM (
                    SELECT DISTINCT ON (a."TenantId", a."CandidateAccountId") a."CandidateId", a."CandidateAccountId"
                    FROM applications."Applications" AS a
                    WHERE a."CandidateAccountId" IS NOT NULL
                    ORDER BY a."TenantId", a."CandidateAccountId", a."AppliedAtUtc" DESC
                ) AS latest
                WHERE c."Id" = latest."CandidateId" AND c."Email" NOT LIKE '%@account.invalid';
                """);

            migrationBuilder.CreateIndex(
                name: "IX_Candidates_CandidateAccountId_TenantId",
                schema: "applications",
                table: "Candidates",
                columns: new[] { "CandidateAccountId", "TenantId" },
                unique: true,
                filter: "\"CandidateAccountId\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Candidates_CandidateAccountId_TenantId",
                schema: "applications",
                table: "Candidates");

            migrationBuilder.DropColumn(
                name: "CandidateAccountId",
                schema: "applications",
                table: "Candidates");

            migrationBuilder.CreateIndex(
                name: "IX_Candidates_TenantId_Email",
                schema: "applications",
                table: "Candidates",
                columns: new[] { "TenantId", "Email" },
                unique: true);
        }
    }
}
