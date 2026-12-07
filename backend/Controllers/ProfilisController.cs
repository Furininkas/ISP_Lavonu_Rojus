using LavonuRojus.Data;
using LavonuRojus.Dtos;
using LavonuRojus.Infrastructure;
using LavonuRojus.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Controllers;

/// <summary>Peržiūrėti, redaguoti, ištrinti profilį.</summary>
[ApiController]
[Authorize]
[Route("api/profilis")]
public class ProfilisController(AppDbContext db, IPasswordHasher<Naudotojas> hasher) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Gauti()
    {
        var n = await db.Naudotojai.FindAsync(User.Id());
        return n == null ? NotFound() : Ok(NaudotojasView.From(n));
    }

    [HttpPut]
    public async Task<IActionResult> Redaguoti(ProfilisDto dto)
    {
        var n = await db.Naudotojai.FindAsync(User.Id());
        if (n == null) return NotFound();
        var email = dto.ElPastas.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(dto.Vardas) || string.IsNullOrWhiteSpace(dto.Pavarde))
            return BadRequest(new { klaida = "Vardas ir pavardė privalomi." });
        if (!AuthController.ElPastasTinkamas(email)) return BadRequest(new { klaida = "Neteisingas el. pašto adresas." });
        if (await db.Naudotojai.AnyAsync(x => x.Id != n.Id && x.ElPastas == email))
            return Conflict(new { klaida = "Šis el. paštas jau naudojamas." });
        var slapyvardis = string.IsNullOrWhiteSpace(dto.Slapyvardis) ? n.Slapyvardis : dto.Slapyvardis.Trim();
        if (await db.Naudotojai.AnyAsync(x => x.Id != n.Id && x.Slapyvardis == slapyvardis))
            return Conflict(new { klaida = "Toks slapyvardis jau užimtas." });
        if (dto.GimimoData is { } g && g > DateOnly.FromDateTime(DateTime.Today))
            return BadRequest(new { klaida = "Gimimo data negali būti ateityje." });

        // velionių duomenys (sequence diagram "Redaguoti profilį"): check all of them before saving anything
        var velioniai = dto.Velioniai ?? [];
        var mano = await db.Velioniai.Where(v => v.NaudotojasId == n.Id).ToDictionaryAsync(v => v.Id);
        foreach (var v in velioniai)
        {
            if (v.Id is { } vid && !mano.ContainsKey(vid)) return BadRequest(new { klaida = "Velionis nerastas." });
            if (VelioniaiController.Patikrinti(new VelionisDto(v.Vardas, v.Pavarde, v.GimimoData, v.MirtiesData, v.LaidojimoData)) is { } vk)
                return BadRequest(new { klaida = $"{v.Vardas} {v.Pavarde}: {vk}".Trim() });
        }
        foreach (var v in velioniai)
        {
            var e = v.Id is { } vid ? mano[vid] : db.Velioniai.Add(new Velionis { NaudotojasId = n.Id }).Entity;
            e.Vardas = v.Vardas.Trim(); e.Pavarde = v.Pavarde.Trim();
            e.GimimoData = v.GimimoData; e.MirtiesData = v.MirtiesData; e.LaidojimoData = v.LaidojimoData;
        }

        n.Vardas = dto.Vardas.Trim(); n.Pavarde = dto.Pavarde.Trim(); n.ElPastas = email; n.Slapyvardis = slapyvardis;
        n.TelefonoNr = dto.TelefonoNr; n.Adresas = dto.Adresas; n.GimimoData = dto.GimimoData;
        if (!string.IsNullOrEmpty(dto.NaujasSlaptazodis))
        {
            if (dto.NaujasSlaptazodis.Length < 8) return BadRequest(new { klaida = "Slaptažodis turi būti bent 8 simbolių." });
            n.Slaptazodis = hasher.HashPassword(n, dto.NaujasSlaptazodis);
        }
        await db.SaveChangesAsync();
        return Ok(NaudotojasView.From(n));
    }

    [HttpDelete]
    public async Task<IActionResult> Istrinti()
    {
        var n = await db.Naudotojai.FindAsync(User.Id());
        if (n == null) return NotFound();
        var aktyvus = await db.Uzsakymai.AnyAsync(u => u.NaudotojasId == n.Id &&
            (u.Busena == UzsakymoBusena.Naujas || u.Busena == UzsakymoBusena.Patvirtintas));
        if (aktyvus) return Conflict(new { klaida = "Turite vykdomų užsakymų. Atšaukite juos prieš ištrindami profilį." });
        // a supplier keeps its catalogue; only the login is removed
        await db.Tiekejai.Where(t => t.NaudotojasId == n.Id).ExecuteUpdateAsync(s => s.SetProperty(t => t.NaudotojasId, (int?)null));
        db.Naudotojai.Remove(n);
        await db.SaveChangesAsync();
        await HttpContext.SignOutAsync();
        return NoContent();
    }
}
