using LavonuRojus.Data;
using LavonuRojus.Dtos;
using LavonuRojus.Infrastructure;
using LavonuRojus.Models;
using LavonuRojus.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Controllers;

/// <summary>Sudaryti palaikų transportavimo maršrutą.</summary>
[ApiController]
[Authorize]
[Route("api/marsrutas")]
public class MarsrutasController(AppDbContext db, ZemelapioTiekejas zemelapis) : ControllerBase
{
    async Task<Uzsakymas?> ManoUzsakymas(int id) =>
        await db.Uzsakymai.Include(u => u.Paslaugos).ThenInclude(p => p.Paslauga).Include(u => u.Marsrutai)
            .FirstOrDefaultAsync(u => u.Id == id && (u.NaudotojasId == User.Id() || User.IsInRole(Roles.Darbuotojas)));

    /// <summary>"Atrinkti paslaugas, turinčias vietas" – the order's service lines that have a location.</summary>
    [HttpGet("vietos")]
    public async Task<IActionResult> Vietos([FromQuery] int uzsakymasId)
    {
        var u = await ManoUzsakymas(uzsakymasId);
        if (u == null) return NotFound(new { klaida = "Užsakymas nerastas." });
        return Ok(u.Paslaugos.Where(p => !string.IsNullOrWhiteSpace(p.Vieta))
            .OrderBy(p => p.VykdymoData).ThenBy(p => p.PradziosLaikas)
            .Select(p => new { p.Id, Paslauga = p.Paslauga!.Pavadinimas, p.Vieta, p.VykdymoData, p.PradziosLaikas }));
    }

    [HttpPost]
    public async Task<IActionResult> Sudaryti(MarsrutoUzklausaDto dto, CancellationToken ct)
    {
        var vietos = dto.Vietos.Where(v => !string.IsNullOrWhiteSpace(v)).Select(v => v.Trim()).ToList();
        if (vietos.Count < 2) return BadRequest(new { klaida = "Pasirinkite bent dvi vietas." });
        if (vietos.Count > 8) return BadRequest(new { klaida = "Vienu metu galima pasirinkti ne daugiau kaip 8 vietas." });

        Uzsakymas? u = null;
        if (dto.UzsakymasId is { } uid && (u = await ManoUzsakymas(uid)) == null)
            return NotFound(new { klaida = "Užsakymas nerastas." });

        ZemelapioTiekejas.Marsrutas m;
        try { m = await zemelapis.Sudaryti(vietos, ct); }
        catch (ZemelapioTiekejas.ZemelapioKlaida e) { return StatusCode(502, new { klaida = e.Message }); }

        if (u != null)
        {
            db.Marsrutai.RemoveRange(u.Marsrutai);
            foreach (var a in m.Atkarpos)
                db.Marsrutai.Add(new Marsrutas
                {
                    UzsakymasId = u.Id, PradziosAdresas = a.Nuo.Adresas, PabaigosAdresas = a.Iki.Adresas,
                    PradziosPlatuma = a.Nuo.Platuma, PradziosIlguma = a.Nuo.Ilguma,
                    PabaigosPlatuma = a.Iki.Platuma, PabaigosIlguma = a.Iki.Ilguma,
                    Atstumas = a.AtstumasKm, NumatomaTrukme = a.TrukmeMin,
                });
            await db.SaveChangesAsync(ct);
        }
        return Ok(m);
    }
}
