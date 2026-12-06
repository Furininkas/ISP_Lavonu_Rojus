using LavonuRojus.Data;
using LavonuRojus.Infrastructure;
using LavonuRojus.Models;
using LavonuRojus.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Controllers;

/// <summary>Peržiūrėti / eksportuoti tvarkaraštį – scheduled service lines of non-cancelled orders.</summary>
[ApiController]
[Authorize]
[Route("api/tvarkarastis")]
public class TvarkarastisController(AppDbContext db) : ControllerBase
{
    public record Irasas(DateOnly Data, string? Laikas, string Paslauga, string? Vieta, int TrukmeMin, string Velionis,
        string Klientas, string Tiekejas, int UzsakymasId, UzsakymoBusena Busena);

    async Task<List<Irasas>> Irasai(DateOnly nuo, DateOnly iki)
    {
        var q = db.PaslaugosUzsakymai
            .Where(p => p.VykdymoData >= nuo && p.VykdymoData <= iki && p.Uzsakymas!.Busena != UzsakymoBusena.Atsauktas);
        if (User.IsTiekejas())
        {
            var uid = User.Id();
            q = q.Where(p => p.Paslauga!.Tiekejas!.NaudotojasId == uid);
        }
        else if (!User.IsDarbuotojas())
        {
            var uid = User.Id();
            q = q.Where(p => p.Uzsakymas!.NaudotojasId == uid);
        }
        return await q.OrderBy(p => p.VykdymoData).ThenBy(p => p.PradziosLaikas)
            .Select(p => new Irasas(p.VykdymoData, p.PradziosLaikas, p.Paslauga!.Pavadinimas, p.Vieta, p.Paslauga.TrukmeMin,
                p.Uzsakymas!.Velionis!.Vardas + " " + p.Uzsakymas.Velionis.Pavarde,
                p.Uzsakymas.Naudotojas!.Vardas + " " + p.Uzsakymas.Naudotojas.Pavarde,
                p.Paslauga.Tiekejas!.Pavadinimas, p.UzsakymasId, p.Uzsakymas.Busena))
            .ToListAsync();
    }

    static string? PatikrintiLaikotarpi(DateOnly nuo, DateOnly iki)
    {
        if (iki < nuo) return "Laikotarpio pabaiga negali būti ankstesnė už pradžią.";
        if (iki.DayNumber - nuo.DayNumber > 366) return "Laikotarpis negali būti ilgesnis nei metai.";
        return null;
    }

    [HttpGet]
    public async Task<IActionResult> Gauti([FromQuery] DateOnly? nuo, [FromQuery] DateOnly? iki)
    {
        var n = nuo ?? DateOnly.FromDateTime(DateTime.Today);
        var i = iki ?? n.AddDays(30);
        if (PatikrintiLaikotarpi(n, i) is { } klaida) return BadRequest(new { klaida });
        return Ok(new { Nuo = n, Iki = i, Irasai = await Irasai(n, i) });
    }

    /// <summary>Excel (.xlsx) export. The PDF variant is the frontend print view of <see cref="Gauti"/>.</summary>
    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpGet("eksportas")]
    public async Task<IActionResult> Eksportuoti([FromQuery] DateOnly nuo, [FromQuery] DateOnly iki)
    {
        if (PatikrintiLaikotarpi(nuo, iki) is { } klaida) return BadRequest(new { klaida });
        var irasai = await Irasai(nuo, iki);
        if (irasai.Count == 0) return NotFound(new { klaida = "Pasirinktame laikotarpyje suplanuotų paslaugų nėra." });
        var bytes = XlsxRasytojas.Rasyti("Tvarkaraštis",
            ["Data", "Laikas", "Paslauga", "Vieta", "Trukmė, min", "Velionis", "Klientas", "Tiekėjas", "Užsakymas"],
            irasai.Select(r => (IReadOnlyList<string>)[r.Data.ToString("yyyy-MM-dd"), r.Laikas ?? "", r.Paslauga, r.Vieta ?? "",
                r.TrukmeMin.ToString(), r.Velionis, r.Klientas, r.Tiekejas, $"#{r.UzsakymasId}"]));
        return File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"tvarkarastis_{nuo:yyyyMMdd}-{iki:yyyyMMdd}.xlsx");
    }
}
