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
public class TvarkarastisController(AppDbContext db, IWebHostEnvironment env) : ControllerBase
{
    public record Irasas(DateOnly Data, string? Laikas, string Paslauga, string? Vieta, int TrukmeMin, string Velionis,
        string Klientas, string Tiekejas, int UzsakymasId, UzsakymoBusena Busena, int PaslaugosUzsakymasId);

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
                p.Paslauga.Tiekejas!.Pavadinimas, p.UzsakymasId, p.Uzsakymas.Busena, p.Id))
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

    string Katalogas() { var k = Path.Combine(env.ContentRootPath, "App_Data", "tvarkarasciai"); Directory.CreateDirectory(k); return k; }

    /// <summary>
    /// Eksportuoti tvarkaraštį (sequence diagram): check the period, select the services planned in it, put every one
    /// into the schedule ("Tvarkaraščio paslauga"), generate a PDF or Excel file ("Tvarkaraščio failas") and return it.
    /// </summary>
    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpGet("eksportas")]
    public async Task<IActionResult> Eksportuoti([FromQuery] DateOnly nuo, [FromQuery] DateOnly iki, [FromQuery] string formatas = "xlsx")
    {
        if (PatikrintiLaikotarpi(nuo, iki) is { } klaida) return BadRequest(new { klaida });
        var pdf = formatas.Equals("pdf", StringComparison.OrdinalIgnoreCase);
        if (!pdf && !formatas.Equals("xlsx", StringComparison.OrdinalIgnoreCase)) return BadRequest(new { klaida = "Pasirinkite PDF arba Excel formatą." });
        var irasai = await Irasai(nuo, iki);
        if (irasai.Count == 0) return NotFound(new { klaida = "Pasirinktame laikotarpyje suplanuotų paslaugų nėra." });

        var kas = await db.Naudotojai.Where(n => n.Id == User.Id()).Select(n => n.Vardas + " " + n.Pavarde).FirstAsync();
        var bytes = pdf
            ? PdfDokumentai.Tvarkarastis(nuo, iki, irasai.Select(r => new TvarkarascioEilute(r.Data, r.Laikas, r.Paslauga, r.Vieta, r.TrukmeMin, r.Velionis, r.Tiekejas, r.UzsakymasId)).ToList(), kas)
            : XlsxRasytojas.Rasyti("Tvarkaraštis",
                ["Data", "Laikas", "Paslauga", "Vieta", "Trukmė, min", "Velionis", "Klientas", "Tiekėjas", "Užsakymas"],
                irasai.Select(r => (IReadOnlyList<string>)[r.Data.ToString("yyyy-MM-dd"), r.Laikas ?? "", r.Paslauga, r.Vieta ?? "",
                    r.TrukmeMin.ToString(), r.Velionis, r.Klientas, r.Tiekejas, $"#{r.UzsakymasId}"]));

        var failas = new TvarkarascioFailas
        {
            Tipas = pdf, SukurimoData = DateOnly.FromDateTime(DateTime.Today), NaudotojasId = User.Id(),
            Pavadinimas = $"tvarkarastis_{nuo:yyyyMMdd}-{iki:yyyyMMdd}.{(pdf ? "pdf" : "xlsx")}",
            Dydis = Math.Round(bytes.Length / 1024.0, 1),
            Paslaugos = irasai.Select(r => new TvarkarascioPaslauga { PaslaugosUzsakymasId = r.PaslaugosUzsakymasId }).ToList(),
        };
        db.TvarkarasciuFailai.Add(failas);
        await db.SaveChangesAsync();
        await System.IO.File.WriteAllBytesAsync(Path.Combine(Katalogas(), $"{failas.Id}_{failas.Pavadinimas}"), bytes);
        return File(bytes, Tipas(pdf), failas.Pavadinimas);
    }

    static string Tipas(bool pdf) => pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    /// <summary>Previously exported schedule files.</summary>
    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpGet("failai")]
    public async Task<IActionResult> Failai() =>
        Ok(await db.TvarkarasciuFailai.OrderByDescending(f => f.Id).Take(20)
            .Select(f => new { f.Id, f.Pavadinimas, Formatas = f.Tipas ? "PDF" : "Excel", f.SukurimoData, f.Dydis, Paslaugu = f.Paslaugos.Count,
                Sukure = f.Naudotojas!.Vardas + " " + f.Naudotojas.Pavarde })
            .ToListAsync());

    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpGet("failai/{id:int}")]
    public async Task<IActionResult> Failas(int id)
    {
        var f = await db.TvarkarasciuFailai.FindAsync(id);
        var kelias = f == null ? null : Path.Combine(Katalogas(), $"{f.Id}_{f.Pavadinimas}");
        if (kelias == null || !System.IO.File.Exists(kelias)) return NotFound(new { klaida = "Failas nerastas." });
        return File(await System.IO.File.ReadAllBytesAsync(kelias), Tipas(f!.Tipas), f.Pavadinimas);
    }
}
