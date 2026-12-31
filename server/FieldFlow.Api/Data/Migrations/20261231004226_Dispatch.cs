using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FieldFlow.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class Dispatch : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "request_key",
                table: "teams",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateOnly>(
                name: "away_until",
                table: "members",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "latitude",
                table: "members",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "longitude",
                table: "members",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "seen_at",
                table: "members",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "skills",
                table: "members",
                type: "jsonb",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "tools",
                table: "members",
                type: "jsonb",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<DateTime>(
                name: "accepted_at",
                table: "jobs",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "arrived_at",
                table: "jobs",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "asset_id",
                table: "jobs",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_request",
                table: "jobs",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "minutes",
                table: "jobs",
                type: "integer",
                nullable: false,
                defaultValue: 60);

            migrationBuilder.AddColumn<string>(
                name: "needs",
                table: "jobs",
                type: "jsonb",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "waits_for",
                table: "jobs",
                type: "character varying(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "assets",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    team_id = table.Column<Guid>(type: "uuid", nullable: false),
                    type = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    customer = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    address = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    serial = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    installed_on = table.Column<DateOnly>(type: "date", nullable: true),
                    warranty_until = table.Column<DateOnly>(type: "date", nullable: true),
                    every_months = table.Column<int>(type: "integer", nullable: true),
                    notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_assets", x => x.id);
                    table.ForeignKey(
                        name: "fk_assets_teams_team_id",
                        column: x => x.team_id,
                        principalTable: "teams",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.Sql("update teams set request_key = replace(gen_random_uuid()::text, '-', '')");
            migrationBuilder.CreateIndex(
                name: "ix_teams_request_key",
                table: "teams",
                column: "request_key",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_jobs_asset_id",
                table: "jobs",
                column: "asset_id");

            migrationBuilder.CreateIndex(
                name: "ix_assets_team_id",
                table: "assets",
                column: "team_id");

            migrationBuilder.AddForeignKey(
                name: "fk_jobs_assets_asset_id",
                table: "jobs",
                column: "asset_id",
                principalTable: "assets",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_jobs_assets_asset_id",
                table: "jobs");

            migrationBuilder.DropTable(
                name: "assets");

            migrationBuilder.DropIndex(
                name: "ix_teams_request_key",
                table: "teams");

            migrationBuilder.DropIndex(
                name: "ix_jobs_asset_id",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "request_key",
                table: "teams");

            migrationBuilder.DropColumn(
                name: "away_until",
                table: "members");

            migrationBuilder.DropColumn(
                name: "latitude",
                table: "members");

            migrationBuilder.DropColumn(
                name: "longitude",
                table: "members");

            migrationBuilder.DropColumn(
                name: "seen_at",
                table: "members");

            migrationBuilder.DropColumn(
                name: "skills",
                table: "members");

            migrationBuilder.DropColumn(
                name: "tools",
                table: "members");

            migrationBuilder.DropColumn(
                name: "accepted_at",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "arrived_at",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "asset_id",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "is_request",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "minutes",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "needs",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "waits_for",
                table: "jobs");
        }
    }
}
