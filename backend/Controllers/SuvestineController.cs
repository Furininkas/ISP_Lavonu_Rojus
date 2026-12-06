using LavonuRojus.Data;
using LavonuRojus.Dtos;
using LavonuRojus.Infrastructure;
using LavonuRojus.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Controllers;

/// <summary>Dashboard numbers for the account, supplier and admin screens, plus user administration.</summary>
[ApiController]
[Authorize]
[Route("api")]
public class SuvestineController(AppDbContext db) : ControllerBase
{
    public record Kortele(string Pavadinimas, string Reiksme, string Pastaba);

    [HttpGet("suvestine")]
    public async Task<IActionResult> Suvestine()
    {
        var today = DateOnly.FromDateTime(DateTime.Today);
        var uid = User.Id();
        var aktyvios = new[] { UzsakymoBusena.Naujas, UzsakymoBusena.Patvirtintas };

        if (User.IsDarbuotojas())
        {
            var menesioPradzia = new DateOnly(today.Year, today.Month, 1);
            return Ok(new[]
            {
                new Kortele("Naudotojai", (await db.Naudotojai.CountAsync()).ToString(), $"{await db.Naudotojai.CountAsync(n => n.SukurimoData >= menesioPradzia)} nauji šį mėnesį"),
                new Kortele("Tiekėjai", (await db.Tiekejai.CountAsync()).ToString(), $"{await db.Paslaugos.CountAsync(p => p.Busena)} aktyvios paslaugos"),
                new Kortele("Užsakymai", (await db.Uzsakymai.CountAsync()).ToString(), $"{await db.Uzsakymai.CountAsync(u => u.Busena == UzsakymoBusena.Naujas)} laukia patvirtinimo"),
                new Kortele("Pasibaigusios prekės", (await db.Prekes.CountAsync(p => p.Likutis == 0)).ToString(), "Reikia papildyti sandėlį"),
            });
        }
        if (User.IsTiekejas())
        {
            var t = await db.Tiekejai.FirstOrDefaultAsync(x => x.NaudotojasId == uid);
            if (t == null) return Ok(Array.Empty<Kortele>());
            var menesioPradzia = new DateOnly(today.Year, today.Month, 1);
            var pajamos = await db.PaslaugosUzsakymai
                .Where(p => p.Paslauga!.TiekejasId == t.Id && p.Uzsakymas!.Busena != UzsakymoBusena.Atsauktas && p.Uzsakymas.Data >= menesioPradzia)
                .SumAsync(p => p.VienetoKaina * p.Kiekis);
            return Ok(new[]
            {
                new Kortele("Aktyvios paslaugos", (await db.Paslaugos.CountAsync(p => p.TiekejasId == t.Id && p.Busena)).ToString(), "Matomos kataloge"),
                new Kortele("Artėjantys darbai", (await db.PaslaugosUzsakymai.CountAsync(p => p.Paslauga!.TiekejasId == t.Id && p.VykdymoData >= today && aktyvios.Contains(p.Uzsakymas!.Busena))).ToString(), "Suplanuotos paslaugos"),
                new Kortele("Šio mėnesio pajamos", $"{pajamos:0.00} €", "Nuo mėnesio pradžios"),
            });
        }
        return Ok(new[]
        {
            new Kortele("Aktyvūs užsakymai", (await db.Uzsakymai.CountAsync(u => u.NaudotojasId == uid && aktyvios.Contains(u.Busena))).ToString(), "Nauji ir patvirtinti"),
            new Kortele("Priminimai", (await db.Priminimai.CountAsync(p => p.Velionis!.NaudotojasId == uid && p.AtminimoData >= today)).ToString(), "Artėjančios datos"),
            new Kortele("Artimieji", (await db.Velioniai.CountAsync(v => v.NaudotojasId == uid)).ToString(), "Įvesti velioniai"),
        });
    }

    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpGet("admin/naudotojai")]
    public async Task<IActionResult> Naudotojai() =>
        Ok((await db.Naudotojai.OrderBy(n => n.Tipas).ThenBy(n => n.Pavarde).ToListAsync()).Select(n => NaudotojasView.From(n)));

    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpPut("admin/naudotojai/{id:int}/aktyvumas")]
    public async Task<IActionResult> Aktyvumas(int id, AktyvumasDto dto)
    {
        if (id == User.Id()) return BadRequest(new { klaida = "Savo paskyros užblokuoti negalima." });
        var n = await db.Naudotojai.FindAsync(id);
        if (n == null) return NotFound();
        n.Busena = dto.Aktyvus;
        await db.SaveChangesAsync();
        return Ok(NaudotojasView.From(n));
    }
}
