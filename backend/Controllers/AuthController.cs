using System.Net.Mail;
using System.Security.Claims;
using LavonuRojus.Data;
using LavonuRojus.Dtos;
using LavonuRojus.Infrastructure;
using LavonuRojus.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Controllers;

/// <summary>Registruotis, Prisijungti, Atsijungti.</summary>
[ApiController]
[Route("api/auth")]
public class AuthController(AppDbContext db, IPasswordHasher<Naudotojas> hasher) : ControllerBase
{
    public static bool ElPastasTinkamas(string email) => MailAddress.TryCreate(email, out var a) && a.Address == email;

    [HttpPost("registracija")]
    public async Task<IActionResult> Registruotis(RegistracijaDto dto)
    {
        var email = dto.ElPastas.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(dto.Vardas) || string.IsNullOrWhiteSpace(dto.Pavarde))
            return BadRequest(new { klaida = "Įveskite vardą ir pavardę." });
        if (!ElPastasTinkamas(email)) return BadRequest(new { klaida = "Neteisingas el. pašto adresas." });
        if (dto.Slaptazodis.Length < 8) return BadRequest(new { klaida = "Slaptažodis turi būti bent 8 simbolių." });
        // employees are created by administrators, not self-registration
        var tipas = dto.Tipas ?? NaudotojoTipas.Klientas;
        if (tipas == NaudotojoTipas.Darbuotojas) return BadRequest(new { klaida = "Darbuotojo paskyros registruoti negalima." });
        if (tipas == NaudotojoTipas.Tiekejas && string.IsNullOrWhiteSpace(dto.ImonesPavadinimas))
            return BadRequest(new { klaida = "Tiekėjui būtina nurodyti įmonės pavadinimą." });

        var slapyvardis = string.IsNullOrWhiteSpace(dto.Slapyvardis) ? email.Split('@')[0] : dto.Slapyvardis.Trim();
        if (await db.Naudotojai.AnyAsync(n => n.ElPastas == email))
            return Conflict(new { klaida = "Naudotojas su tokiu el. paštu jau egzistuoja." });
        if (await db.Naudotojai.AnyAsync(n => n.Slapyvardis == slapyvardis))
            return Conflict(new { klaida = "Toks slapyvardis jau užimtas." });

        var n = new Naudotojas
        {
            Vardas = dto.Vardas.Trim(), Pavarde = dto.Pavarde.Trim(), ElPastas = email, Slapyvardis = slapyvardis,
            TelefonoNr = dto.TelefonoNr, Tipas = tipas,
        };
        n.Slaptazodis = hasher.HashPassword(n, dto.Slaptazodis);
        db.Naudotojai.Add(n);
        if (tipas == NaudotojoTipas.Tiekejas)
            db.Tiekejai.Add(new Tiekejas { Pavadinimas = dto.ImonesPavadinimas!.Trim(), ElPastas = email, TelefonoNr = dto.TelefonoNr, Naudotojas = n });
        await db.SaveChangesAsync();
        return Ok(NaudotojasView.From(n));
    }

    [HttpPost("prisijungimas")]
    public async Task<IActionResult> Prisijungti(PrisijungimasDto dto)
    {
        var login = dto.Prisijungimas.Trim();
        var loginLower = login.ToLowerInvariant();
        var n = await db.Naudotojai.FirstOrDefaultAsync(x => x.ElPastas == loginLower || x.Slapyvardis == login);
        if (n == null || hasher.VerifyHashedPassword(n, n.Slaptazodis, dto.Slaptazodis) == PasswordVerificationResult.Failed)
            return Unauthorized(new { klaida = "Neteisingi prisijungimo duomenys." });
        if (!n.Busena) return StatusCode(403, new { klaida = "Paskyra užblokuota. Susisiekite su administracija." });

        n.PaskutinioPrisijungimoData = DateOnly.FromDateTime(DateTime.Today);
        await db.SaveChangesAsync();

        var identity = new ClaimsIdentity([
            new Claim(ClaimTypes.NameIdentifier, n.Id.ToString()),
            new Claim(ClaimTypes.Name, n.Slapyvardis),
            new Claim(ClaimTypes.Role, n.Tipas.ToString()),
        ], CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(new ClaimsPrincipal(identity));
        return Ok(await View(n));
    }

    [HttpPost("atsijungimas")]
    public async Task<IActionResult> Atsijungti()
    {
        await HttpContext.SignOutAsync();
        return NoContent();
    }

    [Authorize]
    [HttpGet("as")]
    public async Task<IActionResult> As()
    {
        var n = await db.Naudotojai.FindAsync(User.Id());
        if (n == null || !n.Busena)
        {
            await HttpContext.SignOutAsync();
            return Unauthorized();
        }
        return Ok(await View(n));
    }

    async Task<NaudotojasView> View(Naudotojas n)
    {
        int? tiekejasId = n.Tipas == NaudotojoTipas.Tiekejas
            ? await db.Tiekejai.Where(t => t.NaudotojasId == n.Id).Select(t => (int?)t.Id).FirstOrDefaultAsync()
            : null;
        return NaudotojasView.From(n, tiekejasId);
    }
}
