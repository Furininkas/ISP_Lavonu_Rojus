using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LavonuRojus.Migrations
{
    /// <inheritdoc />
    public partial class TiekejoPaskyra : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "NaudotojasId",
                table: "Tiekejai",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Tiekejai_NaudotojasId",
                table: "Tiekejai",
                column: "NaudotojasId");

            migrationBuilder.AddForeignKey(
                name: "FK_Tiekejai_Naudotojai_NaudotojasId",
                table: "Tiekejai",
                column: "NaudotojasId",
                principalTable: "Naudotojai",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Tiekejai_Naudotojai_NaudotojasId",
                table: "Tiekejai");

            migrationBuilder.DropIndex(
                name: "IX_Tiekejai_NaudotojasId",
                table: "Tiekejai");

            migrationBuilder.DropColumn(
                name: "NaudotojasId",
                table: "Tiekejai");
        }
    }
}
