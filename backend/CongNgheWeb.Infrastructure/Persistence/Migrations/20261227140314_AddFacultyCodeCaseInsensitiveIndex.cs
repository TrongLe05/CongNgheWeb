using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CongNgheWeb.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFacultyCodeCaseInsensitiveIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """CREATE UNIQUE INDEX IF NOT EXISTS "IX_faculties_code_lower" ON faculties (LOWER(code));""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """DROP INDEX IF EXISTS "IX_faculties_code_lower";""");
        }
    }
}
