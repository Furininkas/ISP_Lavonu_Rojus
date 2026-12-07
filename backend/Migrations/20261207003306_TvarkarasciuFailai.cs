using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace LavonuRojus.Migrations
{
    /// <inheritdoc />
    public partial class TvarkarasciuFailai : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Failas",
                table: "SaskaitosFaktura",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "TvarkarasciuFailai",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Tipas = table.Column<bool>(type: "boolean", nullable: false),
                    SukurimoData = table.Column<DateOnly>(type: "date", nullable: false),
                    Pavadinimas = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Dydis = table.Column<double>(type: "double precision", nullable: false),
                    NaudotojasId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TvarkarasciuFailai", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TvarkarasciuFailai_Naudotojai_NaudotojasId",
                        column: x => x.NaudotojasId,
                        principalTable: "Naudotojai",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "TvarkarasciuPaslaugos",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    TvarkarascioFailasId = table.Column<int>(type: "integer", nullable: false),
                    PaslaugosUzsakymasId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TvarkarasciuPaslaugos", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TvarkarasciuPaslaugos_PaslaugosUzsakymai_PaslaugosUzsakymas~",
                        column: x => x.PaslaugosUzsakymasId,
                        principalTable: "PaslaugosUzsakymai",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_TvarkarasciuPaslaugos_TvarkarasciuFailai_TvarkarascioFailas~",
                        column: x => x.TvarkarascioFailasId,
                        principalTable: "TvarkarasciuFailai",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_TvarkarasciuFailai_NaudotojasId",
                table: "TvarkarasciuFailai",
                column: "NaudotojasId");

            migrationBuilder.CreateIndex(
                name: "IX_TvarkarasciuPaslaugos_PaslaugosUzsakymasId",
                table: "TvarkarasciuPaslaugos",
                column: "PaslaugosUzsakymasId");

            migrationBuilder.CreateIndex(
                name: "IX_TvarkarasciuPaslaugos_TvarkarascioFailasId",
                table: "TvarkarasciuPaslaugos",
                column: "TvarkarascioFailasId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TvarkarasciuPaslaugos");

            migrationBuilder.DropTable(
                name: "TvarkarasciuFailai");

            migrationBuilder.DropColumn(
                name: "Failas",
                table: "SaskaitosFaktura");
        }
    }
}
