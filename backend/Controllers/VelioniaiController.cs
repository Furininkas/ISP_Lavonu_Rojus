using LavonuRojus.Data;
using LavonuRojus.Dtos;
using LavonuRojus.Infrastructure;
using LavonuRojus.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Controllers;

[ApiController]
[Authorize]
[Route("api/velioniai")]
public class VelioniaiController(AppDbContext db) : ControllerBase
{
    public static string? Patikrinti(VelionisDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Vardas) || string.IsNullOrWhiteSpace(dto.Pavarde)) return "Įveskite velionio vardą ir pavardę.";
        var today = DateOnly.FromDateTime(DateTime.Today);
        if (dto.GimimoData > today) return "Gimimo data negali būti ateityje.";
        if (dto.MirtiesData > today) return "Mirties data negali būti ateityje.";
        if (dto.GimimoData != null && dto.MirtiesData != null && dto.MirtiesData < dto.GimimoData) return "Mirties data negali būti ankstesnė už gimimo datą.";
        if (dto.MirtiesData != null && dto.LaidojimoData != null && dto.LaidojimoData < dto.MirtiesData) return "Laidojimo data negali būti ankstesnė už mirties datą.";
        return null;
    }

    [HttpGet]
    public async Task<IActionResult> Sarasas()
    {
        var q = db.Velioniai.AsQueryable();
        if (!User.IsDarbuotojas()) { var id = User.Id(); q = q.Where(v => v.NaudotojasId == id); }
        return Ok(await q.OrderBy(v => v.Pavarde)
            .Select(v => new { v.Id, v.Vardas, v.Pavarde, v.GimimoData, v.MirtiesData, v.LaidojimoData }).ToListAsync());
    }

    [HttpPost]
    public async Task<IActionResult> Sukurti(VelionisDto dto)
    {
        if (Patikrinti(dto) is { } klaida) return BadRequest(new { klaida });
        var v = new Velionis
        {
            Vardas = dto.Vardas.Trim(), Pavarde = dto.Pavarde.Trim(), GimimoData = dto.GimimoData,
            MirtiesData = dto.MirtiesData, LaidojimoData = dto.LaidojimoData, NaudotojasId = User.Id(),
        };
        db.Velioniai.Add(v);
        await db.SaveChangesAsync();
        return Ok(new { v.Id });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Redaguoti(int id, VelionisDto dto)
    {
        var v = await db.Velioniai.FindAsync(id);
        if (v == null || (v.NaudotojasId != User.Id() && !User.IsDarbuotojas())) return NotFound(new { klaida = "Velionis nerastas." });
        if (Patikrinti(dto) is { } klaida) return BadRequest(new { klaida });
        v.Vardas = dto.Vardas.Trim(); v.Pavarde = dto.Pavarde.Trim();
        v.GimimoData = dto.GimimoData; v.MirtiesData = dto.MirtiesData; v.LaidojimoData = dto.LaidojimoData;
        await db.SaveChangesAsync();
        return Ok(new { v.Id });
    }
}

[ApiController]
[Route("api/tiekejai")]
public class TiekejaiController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Sarasas() =>
        Ok(await db.Tiekejai.OrderBy(t => t.Pavadinimas)
            .Select(t => new { t.Id, t.Pavadinimas, t.Adresas, t.ElPastas, t.TelefonoNr, t.ImonesKodas }).ToListAsync());
}
