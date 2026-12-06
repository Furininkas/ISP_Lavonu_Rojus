using LavonuRojus.Data;
using LavonuRojus.Dtos;
using LavonuRojus.Models;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Services;

public class UzsakymoKlaida(string message) : Exception(message);

/// <summary>Order pricing, stock checks and budget optimisation.</summary>
public class UzsakymoSkaiciuokle(AppDbContext db)
{
    public const decimal PvmTarifas = 0.21m;
    static readonly UzsakymoBusena[] Aktyvios = [UzsakymoBusena.Naujas, UzsakymoBusena.Patvirtintas];

    /// <summary>Goods quantity held by open (new/confirmed) orders, optionally ignoring one order.</summary>
    public async Task<Dictionary<int, int>> Rezervuota(IEnumerable<int> prekiuIds, int? isskyrusUzsakyma = null)
    {
        var ids = prekiuIds.Distinct().ToList();
        return await db.PrekesUzsakymai
            .Where(pu => ids.Contains(pu.PrekeId) && Aktyvios.Contains(pu.Uzsakymas!.Busena)
                         && pu.UzsakymasId != isskyrusUzsakyma)
            .GroupBy(pu => pu.PrekeId)
            .Select(g => new { g.Key, Kiekis = g.Sum(x => x.Kiekis) })
            .ToDictionaryAsync(x => x.Key, x => x.Kiekis);
    }

    public async Task<LikutisView> Likutis(Preke p)
    {
        var rez = (await Rezervuota([p.Id])).GetValueOrDefault(p.Id);
        var laisva = Math.Max(0, p.Likutis - rez);
        return new LikutisView(p.Id, p.Pavadinimas, p.Likutis, rez, laisva, laisva == 0);
    }

    /// <summary>Replaces the order lines from the DTO, validating items, stock and dates, then recalculates totals.</summary>
    public async Task TaikytiEilutes(Uzsakymas u, UzsakymasDto dto)
    {
        if (dto.Prekes.Count == 0 && dto.Paslaugos.Count == 0)
            throw new UzsakymoKlaida("Užsakyme turi būti bent viena prekė arba paslauga.");
        if (dto.Prekes.Any(p => p.Kiekis < 1) || dto.Paslaugos.Any(p => p.Kiekis < 1))
            throw new UzsakymoKlaida("Kiekis turi būti teigiamas.");
        if (dto.Biudzetas is < 0) throw new UzsakymoKlaida("Biudžetas negali būti neigiamas.");

        var prekiuIds = dto.Prekes.Select(p => p.PrekeId).Distinct().ToList();
        var prekes = await db.Prekes.Where(p => prekiuIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id);
        var paslauguIds = dto.Paslaugos.Select(p => p.PaslaugaId).Distinct().ToList();
        var paslaugos = await db.Paslaugos.Where(p => paslauguIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id);

        var rezervuota = await Rezervuota(prekiuIds, u.Id == 0 ? null : u.Id);
        foreach (var g in dto.Prekes.GroupBy(p => p.PrekeId))
        {
            if (!prekes.TryGetValue(g.Key, out var preke)) throw new UzsakymoKlaida($"Prekė #{g.Key} nerasta.");
            var laisva = preke.Likutis - rezervuota.GetValueOrDefault(g.Key);
            if (g.Sum(x => x.Kiekis) > laisva)
                throw new UzsakymoKlaida($"Prekės „{preke.Pavadinimas}“ likutis nepakankamas (laisva: {Math.Max(0, laisva)} vnt.).");
        }

        var siandien = DateOnly.FromDateTime(DateTime.Today);
        foreach (var p in dto.Paslaugos)
        {
            if (!paslaugos.TryGetValue(p.PaslaugaId, out var paslauga) || !paslauga.Busena)
                throw new UzsakymoKlaida($"Paslauga #{p.PaslaugaId} nerasta arba neteikiama.");
            if (p.VykdymoData < siandien)
                throw new UzsakymoKlaida($"Paslaugos „{paslauga.Pavadinimas}“ vykdymo data negali būti praeityje.");
        }

        // keep existing per-line discounts where the same item stays in the order
        var senosPrekes = u.Prekes.ToDictionary(x => x.PrekeId, x => x.Nuolaida);
        db.PrekesUzsakymai.RemoveRange(u.Prekes);
        db.PaslaugosUzsakymai.RemoveRange(u.Paslaugos);
        u.Prekes = dto.Prekes.Select(p => new PrekesUzsakymas
        {
            PrekeId = p.PrekeId, Preke = prekes[p.PrekeId], Kiekis = p.Kiekis,
            Nuolaida = senosPrekes.GetValueOrDefault(p.PrekeId),
        }).ToList();
        u.Paslaugos = dto.Paslaugos.Select(p => new PaslaugosUzsakymas
        {
            PaslaugaId = p.PaslaugaId, Paslauga = paslaugos[p.PaslaugaId], Kiekis = p.Kiekis,
            VienetoKaina = paslaugos[p.PaslaugaId].Kaina, VykdymoData = p.VykdymoData,
            PradziosLaikas = p.PradziosLaikas, Vieta = string.IsNullOrWhiteSpace(p.Vieta) ? paslaugos[p.PaslaugaId].Vieta : p.Vieta,
        }).ToList();
        u.Biudzetas = dto.Biudzetas;
        u.Pastabos = dto.Pastabos;
        Perskaiciuoti(u);
    }

    public static decimal EilutesSuma(PrekesUzsakymas e) => Math.Round(e.Preke!.Kaina * e.Kiekis * (1 - e.Nuolaida / 100m), 2);
    public static decimal EilutesSuma(PaslaugosUzsakymas e) => Math.Round(e.VienetoKaina * e.Kiekis * (1 - e.Nuolaida / 100m), 2);

    /// <summary>Prices include VAT; Pvm stores the VAT part of the total.</summary>
    public static void Perskaiciuoti(Uzsakymas u)
    {
        u.Suma = u.Prekes.Sum(EilutesSuma) + u.Paslaugos.Sum(EilutesSuma);
        u.Pvm = Math.Round(u.Suma * PvmTarifas / (1 + PvmTarifas), 2);
    }

    public record Pasiulymas(string Tipas, int EilutesId, int DabartinisId, string Dabartinis, decimal DabartineKaina,
        int NaujasId, string Naujas, decimal NaujaKaina, int Kiekis, decimal Sutaupoma);

    public record OptimizavimoRezultatas(decimal Suma, decimal? Biudzetas, decimal GalimaSuma, decimal Sutaupoma,
        bool BiudzetasPasiektas, List<Pasiulymas> Pasiulymai);

    /// <summary>
    /// Suggests cheaper alternatives in the same goods category / service type.
    /// With a budget: greedily takes the biggest savings until the total fits.
    /// </summary>
    public async Task<OptimizavimoRezultatas> Optimizuoti(Uzsakymas u)
    {
        var visos = new List<Pasiulymas>();
        var rezervuota = await Rezervuota(await db.Prekes.Select(p => p.Id).ToListAsync(), u.Id);
        var prekes = await db.Prekes.ToListAsync();
        foreach (var e in u.Prekes)
        {
            var alt = prekes
                .Where(p => p.Id != e.PrekeId && p.Kategorija == e.Preke!.Kategorija && p.Kaina < e.Preke.Kaina
                            && p.Likutis - rezervuota.GetValueOrDefault(p.Id) >= e.Kiekis)
                .OrderBy(p => p.Kaina).FirstOrDefault();
            if (alt != null)
                visos.Add(new Pasiulymas("preke", e.Id, e.PrekeId, e.Preke!.Pavadinimas, e.Preke.Kaina, alt.Id,
                    alt.Pavadinimas, alt.Kaina, e.Kiekis, (e.Preke.Kaina - alt.Kaina) * e.Kiekis));
        }

        var paslaugos = await db.Paslaugos.Where(p => p.Busena).ToListAsync();
        foreach (var e in u.Paslaugos)
        {
            var alt = paslaugos
                .Where(p => p.Id != e.PaslaugaId && p.Tipas == e.Paslauga!.Tipas && p.Kaina < e.VienetoKaina)
                .OrderBy(p => p.Kaina).FirstOrDefault();
            if (alt != null)
                visos.Add(new Pasiulymas("paslauga", e.Id, e.PaslaugaId, e.Paslauga!.Pavadinimas, e.VienetoKaina,
                    alt.Id, alt.Pavadinimas, alt.Kaina, e.Kiekis, (e.VienetoKaina - alt.Kaina) * e.Kiekis));
        }

        visos = visos.OrderByDescending(p => p.Sutaupoma).ToList();
        var pasirinkti = new List<Pasiulymas>();
        var suma = u.Suma;
        foreach (var p in visos)
        {
            if (u.Biudzetas is { } b && suma <= b) break;
            pasirinkti.Add(p);
            suma -= p.Sutaupoma;
        }
        var pasiekta = u.Biudzetas is not { } biud || suma <= biud;
        return new OptimizavimoRezultatas(u.Suma, u.Biudzetas, suma, u.Suma - suma, pasiekta, pasirinkti);
    }

    public async Task TaikytiPakeitimus(Uzsakymas u, List<PakeitimasDto> pakeitimai)
    {
        foreach (var k in pakeitimai)
        {
            if (k.Tipas == "preke")
            {
                var e = u.Prekes.FirstOrDefault(x => x.Id == k.EilutesId) ?? throw new UzsakymoKlaida("Eilutė nerasta.");
                var naujas = await db.Prekes.FindAsync(k.NaujasId) ?? throw new UzsakymoKlaida("Prekė nerasta.");
                var laisva = naujas.Likutis - (await Rezervuota([naujas.Id], u.Id)).GetValueOrDefault(naujas.Id);
                if (laisva < e.Kiekis) throw new UzsakymoKlaida($"Prekės „{naujas.Pavadinimas}“ likutis nepakankamas.");
                e.PrekeId = naujas.Id; e.Preke = naujas;
            }
            else if (k.Tipas == "paslauga")
            {
                var e = u.Paslaugos.FirstOrDefault(x => x.Id == k.EilutesId) ?? throw new UzsakymoKlaida("Eilutė nerasta.");
                var naujas = await db.Paslaugos.FindAsync(k.NaujasId) ?? throw new UzsakymoKlaida("Paslauga nerasta.");
                e.PaslaugaId = naujas.Id; e.Paslauga = naujas; e.VienetoKaina = naujas.Kaina;
                e.Vieta = naujas.Vieta ?? e.Vieta;
            }
            else throw new UzsakymoKlaida("Nežinomas pakeitimo tipas.");
        }
        Perskaiciuoti(u);
    }
}
