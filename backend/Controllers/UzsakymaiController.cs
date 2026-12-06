using LavonuRojus.Data;
using LavonuRojus.Dtos;
using LavonuRojus.Infrastructure;
using LavonuRojus.Models;
using LavonuRojus.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Controllers;

/// <summary>Mokėjimo valdymas: užsakymų kūrimas, peržiūra, redagavimas, atšaukimas, sąskaita faktūra, kainos optimizavimas.</summary>
[ApiController]
[Authorize]
[Route("api/uzsakymai")]
public class UzsakymaiController(AppDbContext db, UzsakymoSkaiciuokle skaiciuokle) : ControllerBase
{
    IQueryable<Uzsakymas> SuEilutemis() => db.Uzsakymai
        .Include(u => u.Naudotojas).Include(u => u.Velionis).Include(u => u.Saskaita).Include(u => u.Marsrutai)
        .Include(u => u.Prekes).ThenInclude(p => p.Preke)
        .Include(u => u.Paslaugos).ThenInclude(p => p.Paslauga).ThenInclude(p => p!.Tiekejas);

    async Task<int?> ManoTiekejas() =>
        await db.Tiekejai.Where(t => t.NaudotojasId == User.Id()).Select(t => (int?)t.Id).FirstOrDefaultAsync();

    /// <summary>Clients see their own orders, suppliers orders containing their items, employees everything.</summary>
    async Task<IQueryable<Uzsakymas>> Matomi(IQueryable<Uzsakymas> q)
    {
        if (User.IsDarbuotojas()) return q;
        if (User.IsTiekejas())
        {
            var t = await ManoTiekejas();
            return q.Where(u => u.Paslaugos.Any(p => p.Paslauga!.TiekejasId == t) || u.Prekes.Any(p => p.Preke!.TiekejasId == t));
        }
        var id = User.Id();
        return q.Where(u => u.NaudotojasId == id);
    }

    bool GaliKeisti(Uzsakymas u) => User.IsDarbuotojas() || u.NaudotojasId == User.Id();

    static object View(Uzsakymas u) => new
    {
        u.Id, Numeris = Numeris(u), u.Data, u.Suma, u.Pvm, SumaBePvm = u.Suma - u.Pvm, u.Busena, u.Pastabos, u.Biudzetas,
        Klientas = new { u.Naudotojas!.Id, u.Naudotojas.Vardas, u.Naudotojas.Pavarde, u.Naudotojas.ElPastas, u.Naudotojas.TelefonoNr, u.Naudotojas.Adresas },
        Velionis = new { u.Velionis!.Id, u.Velionis.Vardas, u.Velionis.Pavarde, u.Velionis.GimimoData, u.Velionis.MirtiesData, u.Velionis.LaidojimoData },
        Prekes = u.Prekes.OrderBy(p => p.Id).Select(p => new
        {
            p.Id, p.PrekeId, p.Preke!.Pavadinimas, p.Preke.Kategorija, VienetoKaina = p.Preke.Kaina, p.Kiekis, p.Nuolaida,
            Suma = UzsakymoSkaiciuokle.EilutesSuma(p),
        }),
        Paslaugos = u.Paslaugos.OrderBy(p => p.VykdymoData).ThenBy(p => p.PradziosLaikas).Select(p => new
        {
            p.Id, p.PaslaugaId, p.Paslauga!.Pavadinimas, p.Paslauga.Tipas, Tiekejas = p.Paslauga.Tiekejas?.Pavadinimas,
            p.VienetoKaina, p.Kiekis, p.Nuolaida, p.VykdymoData, p.PradziosLaikas, p.Vieta, Suma = UzsakymoSkaiciuokle.EilutesSuma(p),
        }),
        Saskaita = u.Saskaita == null ? null : new { u.Saskaita.Id, u.Saskaita.SfNumeris, u.Saskaita.Data },
        Marsrutai = u.Marsrutai.OrderBy(m => m.Id).Select(m => new { m.Id, m.PradziosAdresas, m.PabaigosAdresas, m.Atstumas, m.NumatomaTrukme }),
        GalimaRedaguoti = u.Busena == UzsakymoBusena.Naujas,
        GalimaAtsaukti = u.Busena is UzsakymoBusena.Naujas or UzsakymoBusena.Patvirtintas,
    };

    static string Numeris(Uzsakymas u) => $"{u.Data.Year}-{u.Id:D3}";

    [HttpGet]
    public async Task<IActionResult> Sarasas([FromQuery] UzsakymoBusena? busena)
    {
        var q = await Matomi(db.Uzsakymai.Include(u => u.Velionis).Include(u => u.Naudotojas));
        if (busena != null) q = q.Where(u => u.Busena == busena);
        var list = await q.OrderByDescending(u => u.Data).ThenByDescending(u => u.Id)
            .Select(u => new
            {
                u.Id, u.Data, u.Suma, u.Busena,
                Velionis = u.Velionis!.Vardas + " " + u.Velionis.Pavarde,
                Klientas = u.Naudotojas!.Vardas + " " + u.Naudotojas.Pavarde,
                Prekiu = u.Prekes.Sum(p => p.Kiekis), Paslaugu = u.Paslaugos.Count,
                ArtimiausiaData = u.Paslaugos.Min(p => (DateOnly?)p.VykdymoData),
            }).ToListAsync();
        return Ok(list.Select(u => new { u.Id, Numeris = $"{u.Data.Year}-{u.Id:D3}", u.Data, u.Suma, u.Busena, u.Velionis, u.Klientas, u.Prekiu, u.Paslaugu, u.ArtimiausiaData }));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Gauti(int id)
    {
        var u = await (await Matomi(SuEilutemis())).FirstOrDefaultAsync(x => x.Id == id);
        return u == null ? NotFound(new { klaida = "Užsakymas nerastas." }) : Ok(View(u));
    }

    [Authorize(Roles = Roles.Klientas)]
    [HttpPost]
    public async Task<IActionResult> Sukurti(UzsakymasDto dto)
    {
        var naudotojoId = User.Id();
        Velionis? velionis;
        if (dto.VelionisId is { } vid)
        {
            velionis = await db.Velioniai.FirstOrDefaultAsync(v => v.Id == vid && v.NaudotojasId == naudotojoId);
            if (velionis == null) return BadRequest(new { klaida = "Velionis nerastas." });
        }
        else if (dto.NaujasVelionis is { } nv)
        {
            if (VelioniaiController.Patikrinti(nv) is { } k) return BadRequest(new { klaida = k });
            velionis = new Velionis
            {
                Vardas = nv.Vardas.Trim(), Pavarde = nv.Pavarde.Trim(), GimimoData = nv.GimimoData,
                MirtiesData = nv.MirtiesData, LaidojimoData = nv.LaidojimoData, NaudotojasId = naudotojoId,
            };
            db.Velioniai.Add(velionis);
        }
        else return BadRequest(new { klaida = "Nurodykite velionį." });

        var u = new Uzsakymas { Data = DateOnly.FromDateTime(DateTime.Today), NaudotojasId = naudotojoId, Velionis = velionis };
        try { await skaiciuokle.TaikytiEilutes(u, dto); }
        catch (UzsakymoKlaida e) { return BadRequest(new { klaida = e.Message }); }
        db.Uzsakymai.Add(u);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Gauti), new { id = u.Id }, new { u.Id, Numeris = Numeris(u), u.Suma });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Redaguoti(int id, UzsakymasDto dto)
    {
        var u = await SuEilutemis().FirstOrDefaultAsync(x => x.Id == id);
        if (u == null) return NotFound(new { klaida = "Užsakymas nerastas." });
        if (!GaliKeisti(u)) return Forbid();
        if (u.Busena != UzsakymoBusena.Naujas) return Conflict(new { klaida = "Redaguoti galima tik naujus (nepatvirtintus) užsakymus." });
        try { await skaiciuokle.TaikytiEilutes(u, dto); }
        catch (UzsakymoKlaida e) { return BadRequest(new { klaida = e.Message }); }
        await db.SaveChangesAsync();
        return Ok(View(u));
    }

    [HttpPost("{id:int}/atsaukti")]
    public async Task<IActionResult> Atsaukti(int id)
    {
        var u = await SuEilutemis().FirstOrDefaultAsync(x => x.Id == id);
        if (u == null) return NotFound(new { klaida = "Užsakymas nerastas." });
        if (!GaliKeisti(u)) return Forbid();
        if (u.Busena is not (UzsakymoBusena.Naujas or UzsakymoBusena.Patvirtintas))
            return Conflict(new { klaida = "Šio užsakymo atšaukti nebegalima." });
        u.Busena = UzsakymoBusena.Atsauktas;
        await db.SaveChangesAsync();
        return Ok(View(u));
    }

    /// <summary>Employee status changes. Paying an order takes the goods out of stock.</summary>
    [Authorize(Roles = Roles.Darbuotojas)]
    [HttpPost("{id:int}/busena")]
    public async Task<IActionResult> KeistiBusena(int id, BusenaDto dto)
    {
        var u = await SuEilutemis().FirstOrDefaultAsync(x => x.Id == id);
        if (u == null) return NotFound(new { klaida = "Užsakymas nerastas." });
        var leistina = (u.Busena, dto.Busena) switch
        {
            (UzsakymoBusena.Naujas, UzsakymoBusena.Patvirtintas) => true,
            (UzsakymoBusena.Naujas or UzsakymoBusena.Patvirtintas, UzsakymoBusena.Apmoketas) => true,
            (UzsakymoBusena.Naujas or UzsakymoBusena.Patvirtintas, UzsakymoBusena.Atsauktas) => true,
            _ => false,
        };
        if (!leistina) return Conflict(new { klaida = $"Negalima pakeisti būsenos iš {u.Busena} į {dto.Busena}." });
        if (dto.Busena == UzsakymoBusena.Apmoketas)
        {
            foreach (var e in u.Prekes)
            {
                if (e.Preke!.Likutis < e.Kiekis) return Conflict(new { klaida = $"Nepakanka prekės „{e.Preke.Pavadinimas}“ sandėlyje." });
                e.Preke.Likutis -= e.Kiekis;
            }
        }
        u.Busena = dto.Busena;
        await db.SaveChangesAsync();
        return Ok(View(u));
    }

    // ---------- Sąskaita faktūra ----------

    [HttpPost("{id:int}/saskaita")]
    public async Task<IActionResult> GeneruotiSaskaita(int id, PirkejoDuomenysDto dto)
    {
        var u = await SuEilutemis().FirstOrDefaultAsync(x => x.Id == id);
        if (u == null) return NotFound(new { klaida = "Užsakymas nerastas." });
        if (!GaliKeisti(u)) return Forbid();
        if (u.Busena == UzsakymoBusena.Atsauktas) return Conflict(new { klaida = "Atšauktam užsakymui sąskaita neišrašoma." });
        if (string.IsNullOrWhiteSpace(dto.Vardas) || string.IsNullOrWhiteSpace(dto.Adresas))
            return BadRequest(new { klaida = "Įveskite pirkėjo vardą (pavadinimą) ir adresą." });
        if (!AuthController.ElPastasTinkamas(dto.ElPastas.Trim())) return BadRequest(new { klaida = "Neteisingas pirkėjo el. paštas." });
        var kodas = dto.ImonesKodas?.Trim() ?? "";
        if (kodas.Length > 0 && !(kodas.All(char.IsDigit) && (kodas.Length == 9 || kodas.Length == 7)))
            return BadRequest(new { klaida = "Įmonės kodas turi būti sudarytas iš 7 arba 9 skaitmenų." });

        if (u.Saskaita == null)
        {
            var data = DateOnly.FromDateTime(DateTime.Today);
            u.Saskaita = new SaskaitaFaktura
            {
                Data = data, ApmokejimoTerminas = data.AddDays(14), ImonesKodas = kodas,
                SfNumeris = $"LR-{data.Year}-{u.Id:D5}",
            };
        }
        else u.Saskaita.ImonesKodas = kodas;
        await db.SaveChangesAsync();
        return Ok(SaskaitosView(u, dto));
    }

    [HttpGet("{id:int}/saskaita")]
    public async Task<IActionResult> GautiSaskaita(int id)
    {
        var u = await (await Matomi(SuEilutemis())).FirstOrDefaultAsync(x => x.Id == id);
        if (u?.Saskaita == null) return NotFound(new { klaida = "Sąskaita dar neišrašyta." });
        var n = u.Naudotojas!;
        return Ok(SaskaitosView(u, new PirkejoDuomenysDto($"{n.Vardas} {n.Pavarde}", n.ElPastas, n.Adresas ?? "", u.Saskaita.ImonesKodas)));
    }

    /// <summary>The JSON the invoice template (frontend print view) is rendered from.</summary>
    static object SaskaitosView(Uzsakymas u, PirkejoDuomenysDto pirkejas) => new
    {
        u.Saskaita!.SfNumeris, u.Saskaita.Data, u.Saskaita.ApmokejimoTerminas,
        Pardavejas = new { Pavadinimas = "UAB „Lavonų rojus“", ImonesKodas = "300000000", PvmKodas = "LT100000000000", Adresas = "Kaunas, Lietuva", ElPastas = "info@lavonurojus.lt" },
        Pirkejas = new { pirkejas.Vardas, pirkejas.ElPastas, pirkejas.Adresas, ImonesKodas = u.Saskaita.ImonesKodas },
        UzsakymasId = u.Id, UzsakymoNumeris = Numeris(u),
        Eilutes = u.Prekes.Select(p => new { Pavadinimas = p.Preke!.Pavadinimas, p.Kiekis, VienetoKaina = p.Preke.Kaina, p.Nuolaida, Suma = UzsakymoSkaiciuokle.EilutesSuma(p) })
            .Concat(u.Paslaugos.Select(p => new { Pavadinimas = p.Paslauga!.Pavadinimas, p.Kiekis, p.VienetoKaina, p.Nuolaida, Suma = UzsakymoSkaiciuokle.EilutesSuma(p) })),
        SumaBePvm = u.Suma - u.Pvm, u.Pvm, PvmTarifas = UzsakymoSkaiciuokle.PvmTarifas * 100, Viso = u.Suma,
    };

    // ---------- Optimizuoti užsakymo kainą ----------

    [HttpGet("{id:int}/optimizavimas")]
    public async Task<IActionResult> Optimizavimas(int id)
    {
        var u = await SuEilutemis().FirstOrDefaultAsync(x => x.Id == id);
        if (u == null) return NotFound(new { klaida = "Užsakymas nerastas." });
        if (!GaliKeisti(u)) return Forbid();
        return Ok(await skaiciuokle.Optimizuoti(u));
    }

    [HttpPost("{id:int}/optimizavimas")]
    public async Task<IActionResult> TaikytiOptimizavima(int id, OptimizavimoTaikymasDto dto)
    {
        var u = await SuEilutemis().FirstOrDefaultAsync(x => x.Id == id);
        if (u == null) return NotFound(new { klaida = "Užsakymas nerastas." });
        if (!GaliKeisti(u)) return Forbid();
        if (u.Busena != UzsakymoBusena.Naujas) return Conflict(new { klaida = "Optimizuoti galima tik naujus užsakymus." });
        try { await skaiciuokle.TaikytiPakeitimus(u, dto.Pakeitimai); }
        catch (UzsakymoKlaida e) { return BadRequest(new { klaida = e.Message }); }
        await db.SaveChangesAsync();
        return Ok(View(u));
    }
}
