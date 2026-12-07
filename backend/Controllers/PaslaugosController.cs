using LavonuRojus.Data;
using LavonuRojus.Dtos;
using LavonuRojus.Infrastructure;
using LavonuRojus.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Controllers;

/// <summary>Laidotuvių organizavimas: paslaugų peržiūra, kūrimas (keliomis), redagavimas, šalinimas.</summary>
[ApiController]
[Route("api/paslaugos")]
public class PaslaugosController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Sarasas([FromQuery] string? tipas, [FromQuery] int? tiekejasId, [FromQuery] bool visos = false)
    {
        var q = db.Paslaugos.Include(p => p.Tiekejas).AsQueryable();
        // inactive services are only listed for staff/suppliers managing them
        if (!visos || !(User.IsDarbuotojas() || User.IsTiekejas())) q = q.Where(p => p.Busena);
        if (!string.IsNullOrWhiteSpace(tipas)) q = q.Where(p => p.Tipas == tipas);
        if (tiekejasId != null) q = q.Where(p => p.TiekejasId == tiekejasId);
        return Ok(await q.OrderBy(p => p.Tipas).ThenBy(p => p.Pavadinimas)
            .Select(p => new { p.Id, p.Pavadinimas, p.Aprasymas, p.Tipas, p.Kaina, p.Vieta, p.TrukmeMin, p.Busena, p.TiekejasId, Tiekejas = p.Tiekejas!.Pavadinimas })
            .ToListAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Gauti(int id)
    {
        var p = await db.Paslaugos.Include(x => x.Tiekejas).FirstOrDefaultAsync(x => x.Id == id);
        if (p == null) return NotFound(new { klaida = "Paslauga nerasta." });
        return Ok(new { p.Id, p.Pavadinimas, p.Aprasymas, p.Tipas, p.Kaina, p.Vieta, p.TrukmeMin, p.Busena, p.TiekejasId, Tiekejas = p.Tiekejas!.Pavadinimas });
    }

    static string? Patikrinti(PaslaugaDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Pavadinimas)) return "Įveskite paslaugos pavadinimą.";
        if (string.IsNullOrWhiteSpace(dto.Tipas)) return $"Paslaugai „{dto.Pavadinimas}“ nurodykite tipą.";
        if (dto.Kaina <= 0) return $"Paslaugos „{dto.Pavadinimas}“ kaina turi būti didesnė už 0.";
        if (dto.TrukmeMin < 0) return $"Paslaugos „{dto.Pavadinimas}“ trukmė negali būti neigiama.";
        return null;
    }

    async Task<int?> ManoTiekejas() =>
        await db.Tiekejai.Where(t => t.NaudotojasId == User.Id()).Select(t => (int?)t.Id).FirstOrDefaultAsync();

    /// <summary>Sukurti paslaugas – the form collects several services and saves them in one go.</summary>
    [Authorize(Roles = $"{Roles.Darbuotojas},{Roles.Tiekejas}")]
    [HttpPost]
    public async Task<IActionResult> Sukurti(PaslaugosKurimasDto dto)
    {
        if (dto.Paslaugos.Count == 0) return BadRequest(new { klaida = "Sąrašas tuščias." });
        foreach (var p in dto.Paslaugos)
            if (Patikrinti(p) is { } klaida) return BadRequest(new { klaida });

        int tiekejasId;
        if (User.IsTiekejas())
            tiekejasId = await ManoTiekejas() ?? 0;
        else
            tiekejasId = dto.TiekejasId ?? 0;
        if (!await db.Tiekejai.AnyAsync(t => t.Id == tiekejasId)) return BadRequest(new { klaida = "Pasirinkite tiekėją." });

        var naujos = dto.Paslaugos.Select(p => new Paslauga
        {
            Pavadinimas = p.Pavadinimas.Trim(), Tipas = p.Tipas?.Trim(), Kaina = p.Kaina, TrukmeMin = p.TrukmeMin,
            Vieta = p.Vieta, Aprasymas = p.Aprasymas, TiekejasId = tiekejasId, Busena = p.Busena ?? true,
        }).ToList();
        db.Paslaugos.AddRange(naujos);
        await db.SaveChangesAsync();
        return Ok(naujos.Select(p => p.Id));
    }

    async Task<bool> GaliValdyti(Paslauga p) => User.IsDarbuotojas() || (User.IsTiekejas() && await ManoTiekejas() == p.TiekejasId);

    [Authorize(Roles = $"{Roles.Darbuotojas},{Roles.Tiekejas}")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Redaguoti(int id, PaslaugaDto dto)
    {
        var p = await db.Paslaugos.FindAsync(id);
        if (p == null) return NotFound(new { klaida = "Paslauga nerasta." });
        if (!await GaliValdyti(p)) return Forbid();
        if (Patikrinti(dto) is { } klaida) return BadRequest(new { klaida });
        p.Pavadinimas = dto.Pavadinimas.Trim(); p.Tipas = dto.Tipas?.Trim(); p.Kaina = dto.Kaina; p.TrukmeMin = dto.TrukmeMin;
        p.Vieta = dto.Vieta; p.Aprasymas = dto.Aprasymas; p.Busena = dto.Busena ?? p.Busena;
        await db.SaveChangesAsync();
        return Ok(new { p.Id });
    }

    /// <summary>Services used in orders are deactivated instead of deleted, so order history stays intact.</summary>
    [Authorize(Roles = $"{Roles.Darbuotojas},{Roles.Tiekejas}")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Istrinti(int id)
    {
        var p = await db.Paslaugos.FindAsync(id);
        if (p == null) return NotFound(new { klaida = "Paslauga nerasta." });
        if (!await GaliValdyti(p)) return Forbid();
        if (await db.PaslaugosUzsakymai.AnyAsync(x => x.PaslaugaId == id))
        {
            p.Busena = false;
            await db.SaveChangesAsync();
            return Ok(new { deaktyvuota = true, pranesimas = "Paslauga naudojama užsakymuose, todėl ji paslėpta iš katalogo." });
        }
        db.Paslaugos.Remove(p);
        await db.SaveChangesAsync();
        return Ok(new { deaktyvuota = false, pranesimas = "Paslauga ištrinta." });
    }
}
