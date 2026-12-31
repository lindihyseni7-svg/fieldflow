using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FieldFlow.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class CustomerPage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_jobs_report_key",
                table: "jobs");

            // Until now, only finished jobs had a page. Its address stays the same, and all others get one.
            migrationBuilder.RenameColumn(name: "report_key", table: "jobs", newName: "page_key");
            migrationBuilder.Sql("update jobs set page_key = replace(gen_random_uuid()::text, '-', '') where page_key is null");
            migrationBuilder.AlterColumn<string>(name: "page_key", table: "jobs", type: "character varying(32)", maxLength: 32, nullable: false, oldNullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_urgent",
                table: "jobs",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<double>(
                name: "latitude",
                table: "jobs",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "left_at",
                table: "jobs",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "longitude",
                table: "jobs",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "materials",
                table: "jobs",
                type: "jsonb",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "opinion",
                table: "jobs",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "stars",
                table: "jobs",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "type",
                table: "jobs",
                type: "character varying(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "Other");

            migrationBuilder.CreateIndex(
                name: "ix_jobs_page_key",
                table: "jobs",
                column: "page_key",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_jobs_page_key",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "is_urgent",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "latitude",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "left_at",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "longitude",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "materials",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "opinion",
                table: "jobs");

            migrationBuilder.RenameColumn(name: "page_key", table: "jobs", newName: "report_key");
            migrationBuilder.AlterColumn<string>(name: "report_key", table: "jobs", type: "character varying(32)", maxLength: 32, nullable: true, oldNullable: false);
            migrationBuilder.Sql("update jobs set report_key = null where status <> 'Done'");

            migrationBuilder.DropColumn(
                name: "stars",
                table: "jobs");

            migrationBuilder.DropColumn(
                name: "type",
                table: "jobs");

            migrationBuilder.CreateIndex(
                name: "ix_jobs_report_key",
                table: "jobs",
                column: "report_key",
                unique: true);
        }
    }
}
