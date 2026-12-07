using LavonuRojus.Data;
using LavonuRojus.Dtos;
using LavonuRojus.Infrastructure;
using LavonuRojus.Models;
using LavonuRojus.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Controllers;

/// <summary>Prekių valdymas: peržiūra, paieška, kūrimas, redagavimas, šalinimas, likutis.</summary>
[ApiController]
[Route("api/prekes")]
public class PrekesController(AppDbContext db, UzsakymoSkaiciuokle skaiciuokle, IWebHostEnvironment env) : ControllerBase
{
    static readonly string[] LeistiniPaveiksleliai = [".jpg", ".jpeg", ".png", ".webp"];

    [HttpGet]
    public async Task<IActionResult> Sarasas([FromQuery] string? q, [FromQuery] string? kategorija,
        [FromQuery] decimal? kainaNuo, [FromQuery] decimal? kainaIki, [FromQuery] bool? turimos)
    {
        var query = db.Prekes.Include(p => p.Tiekejas).AsQueryable();
        if (!string.IsNullOrWhiteSpace(q))
        {
            var pattern = $"%{q.Trim()}%";
            query = query.Where(p => EF.Functions.ILike(p.Pavadinimas, pattern) || EF.Functions.ILike(p.Aprasas ?? "", pattern));
        }
        if (!string.IsNullOrWhiteSpace(kategorija)) query = query.Where(p => p.Kategorija == kategorija);
        if (kainaNuo != null) query = query.Where(p => p.Kaina >= kainaNuo);
        if (kainaIki != null) query = query.Where(p => p.Kaina <= kainaIki);
        if (turimos == true) query = query.Where(p => p.Likutis > 0);
        return Ok(await query.OrderBy(p => p.Kategorija).ThenBy(p => p.Pavadinimas)
            .Select(p => new { p.Id, p.Pavadinimas, p.Kaina, p.Kategorija, p.Aprasas, p.Spalva, p.Nuotrauka, p.Likutis, p.TiekejasId, Tiekejas = p.Tiekejas!.Pavadinimas })
            .ToListAsync());
    }

    [HttpGet("kategorijos")]
    public async Task<IActionResult> Kategorijos() =>
        Ok(await db.Prekes.Where(p => p.Kategorija != null).Select(p => p.Kategorija!).Distinct().OrderBy(k => k).ToListAsync());

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Gauti(int id)
    {
        var p = await db.Prekes.Include(x => x.Tiekejas).FirstOrDefaultAsync(x => x.Id == id);
        if (p == null) return NotFound(new { klaida = "Prekė nerasta." });
        return Ok(new { p.Id, p.Pavadinimas, p.Kaina, p.Kategorija, p.Aprasas, p.Spalva, p.Nuotrauka, p.Likutis, p.TiekejasId, Tiekejas = p.Tiekejas!.Pavadinimas });
    }

    /// <summary>Skaičiuoti prekės likutį – stock minus quantities reserved by open orders.</summary>
    [Authorize] // any signed-in Naudotojas (Klientas, Darbuotojas, Tiekėjas)
    [HttpGet("{id:int}/likutis")]
    public async Task<IActionResult> Likutis(int id)
    {
        var p = await db.Prekes.FindAsync(id);
        if (p == null) return NotFound(new { klaida = "Prekė nerasta." });
        return Ok(await skaiciuokle.Likutis(p));
    }

    static string? Patikrinti(PrekeDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Pavadinimas)) return "Įveskite prekės pavadinimą.";
        if (dto.Kaina <= 0) return "Kaina turi būti didesnė už 0.";
        if (dto.Likutis < 0) return "Likutis negali būti neigiamas.";
        return null;
    }

    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpPost]
    public async Task<IActionResult> Sukurti(PrekeDto dto)
    {
        if (Patikrinti(dto) is { } klaida) return BadRequest(new { klaida });
        if (!await db.Tiekejai.AnyAsync(t => t.Id == dto.TiekejasId)) return BadRequest(new { klaida = "Pasirinkite tiekėją." });
        var p = new Preke();
        Kopijuoti(dto, p);
        db.Prekes.Add(p);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Gauti), new { id = p.Id }, new { p.Id });
    }

    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Redaguoti(int id, PrekeDto dto)
    {
        var p = await db.Prekes.FindAsync(id);
        if (p == null) return NotFound(new { klaida = "Prekė nerasta." });
        if (Patikrinti(dto) is { } klaida) return BadRequest(new { klaida });
        if (!await db.Tiekejai.AnyAsync(t => t.Id == dto.TiekejasId)) return BadRequest(new { klaida = "Pasirinkite tiekėją." });
        Kopijuoti(dto, p);
        await db.SaveChangesAsync();
        return Ok(new { p.Id });
    }

    static void Kopijuoti(PrekeDto dto, Preke p)
    {
        p.Pavadinimas = dto.Pavadinimas.Trim(); p.Kaina = dto.Kaina; p.Likutis = dto.Likutis;
        p.Kategorija = string.IsNullOrWhiteSpace(dto.Kategorija) ? null : dto.Kategorija.Trim();
        p.Aprasas = dto.Aprasas; p.Spalva = dto.Spalva; p.TiekejasId = dto.TiekejasId;
    }

    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Istrinti(int id)
    {
        var p = await db.Prekes.FindAsync(id);
        if (p == null) return NotFound(new { klaida = "Prekė nerasta." });
        if (await db.PrekesUzsakymai.AnyAsync(x => x.PrekeId == id))
            return Conflict(new { klaida = "Prekė yra užsakymuose, todėl jos ištrinti negalima. Galite nustatyti likutį 0." });
        db.Prekes.Remove(p);
        await db.SaveChangesAsync();
        TrintiNuotrauka(p.Nuotrauka);
        return NoContent();
    }

    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpPost("{id:int}/nuotrauka")]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public async Task<IActionResult> IkeltiNuotrauka(int id, IFormFile failas)
    {
        var p = await db.Prekes.FindAsync(id);
        if (p == null) return NotFound(new { klaida = "Prekė nerasta." });
        var ext = Path.GetExtension(failas.FileName).ToLowerInvariant();
        if (!LeistiniPaveiksleliai.Contains(ext)) return BadRequest(new { klaida = "Leidžiami tik JPG, PNG arba WEBP failai." });
        var dir = Path.Combine(env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot"), "uploads");
        Directory.CreateDirectory(dir);
        var name = $"preke-{id}-{Guid.NewGuid():N}{ext}";
        await using (var fs = System.IO.File.Create(Path.Combine(dir, name))) await failas.CopyToAsync(fs);
        TrintiNuotrauka(p.Nuotrauka);
        p.Nuotrauka = $"/uploads/{name}";
        await db.SaveChangesAsync();
        return Ok(new { p.Nuotrauka });
    }

    void TrintiNuotrauka(string? kelias)
    {
        if (string.IsNullOrEmpty(kelias) || !kelias.StartsWith("/uploads/")) return;
        var file = Path.Combine(env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot"), "uploads", Path.GetFileName(kelias));
        if (System.IO.File.Exists(file)) System.IO.File.Delete(file);
    }
}
