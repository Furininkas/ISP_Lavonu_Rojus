using LavonuRojus.Data;
using LavonuRojus.Dtos;
using LavonuRojus.Infrastructure;
using LavonuRojus.Models;
using LavonuRojus.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Controllers;

/// <summary>Pranešimų valdymas: priminimų peržiūra, rankinis kūrimas ir (darbuotojui) generavimo paleidimas.</summary>
[ApiController]
[Authorize]
[Route("api/priminimai")]
public class PriminimaiController(AppDbContext db, PriminimuServisas servisas) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Sarasas([FromQuery] bool praeje = false)
    {
        var q = db.Priminimai.AsQueryable();
        if (!User.IsDarbuotojas()) { var id = User.Id(); q = q.Where(p => p.Velionis!.NaudotojasId == id); }
        if (!praeje) { var today = DateOnly.FromDateTime(DateTime.Today); q = q.Where(p => p.AtminimoData >= today); }
        return Ok(await q.OrderBy(p => p.AtminimoData)
            .Select(p => new { p.Id, p.Data, p.AtminimoPavadinimas, p.AtminimoData, p.Tekstas, Issiustas = p.Busena, p.VelionisId,
                Velionis = p.Velionis!.Vardas + " " + p.Velionis.Pavarde })
            .ToListAsync());
    }

    [HttpPost]
    public async Task<IActionResult> Sukurti(PriminimasDto dto)
    {
        var v = await db.Velioniai.FirstOrDefaultAsync(x => x.Id == dto.VelionisId && (x.NaudotojasId == User.Id() || User.IsInRole(Roles.Darbuotojas)));
        if (v == null) return BadRequest(new { klaida = "Velionis nerastas." });
        if (string.IsNullOrWhiteSpace(dto.AtminimoPavadinimas)) return BadRequest(new { klaida = "Įveskite priminimo pavadinimą." });
        if (dto.AtminimoData < DateOnly.FromDateTime(DateTime.Today)) return BadRequest(new { klaida = "Data negali būti praeityje." });
        var p = new Priminimas
        {
            VelionisId = v.Id, Data = DateOnly.FromDateTime(DateTime.Today), AtminimoPavadinimas = dto.AtminimoPavadinimas.Trim(),
            AtminimoData = dto.AtminimoData, Tekstas = dto.Tekstas,
        };
        db.Priminimai.Add(p);
        await db.SaveChangesAsync();
        return Ok(new { p.Id });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Istrinti(int id)
    {
        var p = await db.Priminimai.Include(x => x.Velionis).FirstOrDefaultAsync(x => x.Id == id);
        if (p == null || (p.Velionis!.NaudotojasId != User.Id() && !User.IsDarbuotojas())) return NotFound(new { klaida = "Priminimas nerastas." });
        db.Priminimai.Remove(p);
        await db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Runs the daily job now (generate + send) – handy for demos.</summary>
    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpPost("vykdyti")]
    public async Task<IActionResult> Vykdyti(CancellationToken ct) => Ok(await servisas.Vykdyti(ct));
}
