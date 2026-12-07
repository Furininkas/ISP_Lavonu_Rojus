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

    // ---------------- Optimizuoti užsakymo kainą ----------------

    public record KategorijosInfo(string Pavadinimas, int Kiekis, decimal NuoKainos, bool Uzsakyme);
    public record OptimizavimoForma(decimal? Biudzetas, decimal Suma, List<KategorijosInfo> PrekiuKategorijos, List<KategorijosInfo> PaslauguTipai);
    public record VariantoEilute(string Tipas, int Id, string Pavadinimas, string Kategorija, decimal Kaina, string? Tiekejas);
    public record Variantas(string Pavadinimas, decimal Suma, List<VariantoEilute> Eilutes);
    public record OptimizavimoRezultatas(bool Rasta, decimal Biudzetas, decimal MinimaliSuma, List<Variantas> Variantai);

    /// <summary>Goods with at least one free unit (this order's own reservation not counted), grouped by category.</summary>
    async Task<Dictionary<string, List<VariantoEilute>>> PrekiuGrupes(Uzsakymas u)
    {
        var prekes = await db.Prekes.Include(p => p.Tiekejas).Where(p => p.Kategorija != null).ToListAsync();
        var rez = await Rezervuota(prekes.Select(p => p.Id), u.Id == 0 ? null : u.Id);
        return prekes.Where(p => p.Likutis - rez.GetValueOrDefault(p.Id) >= 1)
            .GroupBy(p => p.Kategorija!)
            .ToDictionary(g => g.Key, g => g.Select(p => new VariantoEilute("preke", p.Id, p.Pavadinimas, g.Key, p.Kaina, p.Tiekejas?.Pavadinimas))
                .OrderBy(e => e.Kaina).ToList());
    }

    /// <summary>Active services grouped by service type.</summary>
    async Task<Dictionary<string, List<VariantoEilute>>> PaslauguGrupes() =>
        (await db.Paslaugos.Include(p => p.Tiekejas).Where(p => p.Busena && p.Tipas != null).ToListAsync())
            .GroupBy(p => p.Tipas!)
            .ToDictionary(g => g.Key, g => g.Select(p => new VariantoEilute("paslauga", p.Id, p.Pavadinimas, g.Key, p.Kaina, p.Tiekejas?.Pavadinimas))
                .OrderBy(e => e.Kaina).ToList());

    /// <summary>Steps 1–2: data for the optimisation form (categories, with the ones already in the order pre-ticked).</summary>
    public async Task<OptimizavimoForma> Forma(Uzsakymas u)
    {
        var prekiuKat = u.Prekes.Select(p => p.Preke!.Kategorija).ToHashSet();
        var paslTipai = u.Paslaugos.Select(p => p.Paslauga!.Tipas).ToHashSet();
        static List<KategorijosInfo> Info(Dictionary<string, List<VariantoEilute>> g, HashSet<string?> uzsakyme) =>
            g.OrderBy(x => x.Key).Select(x => new KategorijosInfo(x.Key, x.Value.Count, x.Value[0].Kaina, uzsakyme.Contains(x.Key))).ToList();
        return new OptimizavimoForma(u.Biudzetas, u.Suma, Info(await PrekiuGrupes(u), prekiuKat), Info(await PaslauguGrupes(), paslTipai));
    }

    /// <summary>
    /// Steps 3–12. Checks the input, gets the items of every chosen category, then builds combinations
    /// (one item per category) whose sum fits the budget. Found: two variants – the cheapest one and the one
    /// that uses the budget best. Not found: the minimal possible sum for the chosen categories.
    /// </summary>
    public async Task<OptimizavimoRezultatas> Optimizuoti(Uzsakymas u, OptimizavimoUzklausaDto dto)
    {
        var kategorijos = (dto.PrekiuKategorijos ?? []).Distinct().ToList();
        var tipai = (dto.PaslauguTipai ?? []).Distinct().ToList();
        if (dto.Biudzetas is not > 0 || kategorijos.Count + tipai.Count == 0)
            throw new UzsakymoKlaida("Neteisingi duomenys: biudžetas turi būti didesnis už 0 ir turi būti pasirinkta bent viena kategorija.");
        var biudzetas = dto.Biudzetas.Value;

        // loop: for every chosen category get its goods / services
        var prekiuGrupes = await PrekiuGrupes(u);
        var paslauguGrupes = await PaslauguGrupes();
        var grupes = new List<List<VariantoEilute>>();
        foreach (var k in kategorijos)
            grupes.Add(prekiuGrupes.GetValueOrDefault(k) ?? throw new UzsakymoKlaida($"Kategorijoje „{k}“ šiuo metu nėra prieinamų prekių."));
        foreach (var t in tipai)
            grupes.Add(paslauguGrupes.GetValueOrDefault(t) ?? throw new UzsakymoKlaida($"Paslaugų tipo „{t}“ paslaugų šiuo metu nėra."));

        // the cheapest combination is the cheapest item of every category (lists are sorted by price)
        var pigiausias = grupes.Select(g => g[0]).ToList();
        var minimali = pigiausias.Sum(e => e.Kaina);
        if (minimali > biudzetas)
            return new OptimizavimoRezultatas(false, biudzetas, minimali, [new Variantas("Minimalios sumos variantas", minimali, pigiausias)]);

        // combinations with sum <= budget: depth-first, pruned with the minimal price of the remaining categories
        var likusiuMin = new decimal[grupes.Count + 1];
        for (var i = grupes.Count - 1; i >= 0; i--) likusiuMin[i] = likusiuMin[i + 1] + grupes[i][0].Kaina;
        List<VariantoEilute>? geriausias = null;
        var geriausiaSuma = -1m;
        var dabartinis = new VariantoEilute[grupes.Count];
        var perziureta = 0;
        void Derinti(int i, decimal suma)
        {
            if (perziureta > 200_000 || geriausiaSuma == biudzetas) return;
            if (i == grupes.Count)
            {
                perziureta++;
                if (suma > geriausiaSuma) { geriausiaSuma = suma; geriausias = dabartinis.ToList(); }
                return;
            }
            for (var j = grupes[i].Count - 1; j >= 0; j--) // most expensive first: good sums are found early
            {
                var e = grupes[i][j];
                if (suma + e.Kaina + likusiuMin[i + 1] > biudzetas) continue;
                dabartinis[i] = e;
                Derinti(i + 1, suma + e.Kaina);
            }
        }
        Derinti(0, 0);

        var variantai = new List<Variantas> { new("Ekonomiškiausias variantas", minimali, pigiausias) };
        if (geriausias != null && geriausiaSuma > minimali)
            variantai.Add(new Variantas("Geriausiai išnaudojantis biudžetą", geriausiaSuma, geriausias));
        return new OptimizavimoRezultatas(true, biudzetas, minimali, variantai);
    }

    /// <summary>
    /// Steps 9–10: puts the chosen variant into the order. Lines of the chosen categories are replaced by the
    /// variant's items (quantity 1); a replaced service keeps its date, time and place. Other lines stay.
    /// </summary>
    public async Task TaikytiVarianta(Uzsakymas u, VariantoPasirinkimasDto dto)
    {
        if (dto.Prekes.Count + dto.Paslaugos.Count == 0) throw new UzsakymoKlaida("Variantas tuščias.");
        var prekes = await db.Prekes.Where(p => dto.Prekes.Contains(p.Id)).ToListAsync();
        var paslaugos = await db.Paslaugos.Where(p => dto.Paslaugos.Contains(p.Id) && p.Busena).ToListAsync();
        if (prekes.Count != dto.Prekes.Distinct().Count() || paslaugos.Count != dto.Paslaugos.Distinct().Count())
            throw new UzsakymoKlaida("Varianto prekė arba paslauga nebeprieinama. Optimizuokite iš naujo.");
        var rez = await Rezervuota(prekes.Select(p => p.Id), u.Id);
        foreach (var p in prekes.Where(p => p.Likutis - rez.GetValueOrDefault(p.Id) < 1))
            throw new UzsakymoKlaida($"Prekės „{p.Pavadinimas}“ likutis pasibaigė. Optimizuokite iš naujo.");

        var kategorijos = prekes.Select(p => p.Kategorija).ToHashSet();
        var senos = u.Prekes.Where(e => kategorijos.Contains(e.Preke!.Kategorija)).ToList();
        db.PrekesUzsakymai.RemoveRange(senos);
        u.Prekes.RemoveAll(senos.Contains);
        u.Prekes.AddRange(prekes.Select(p => new PrekesUzsakymas { PrekeId = p.Id, Preke = p, Kiekis = 1 }));

        var siandien = DateOnly.FromDateTime(DateTime.Today);
        var numatytaData = u.Velionis?.LaidojimoData is { } ld && ld >= siandien ? ld
            : u.Paslaugos.Where(e => e.VykdymoData >= siandien).Select(e => (DateOnly?)e.VykdymoData).Min() ?? siandien.AddDays(1);
        foreach (var p in paslaugos)
        {
            var seni = u.Paslaugos.Where(e => e.Paslauga!.Tipas == p.Tipas).ToList();
            var pirmas = seni.OrderBy(e => e.VykdymoData).FirstOrDefault();
            db.PaslaugosUzsakymai.RemoveRange(seni);
            u.Paslaugos.RemoveAll(seni.Contains);
            u.Paslaugos.Add(new PaslaugosUzsakymas
            {
                PaslaugaId = p.Id, Paslauga = p, Kiekis = 1, VienetoKaina = p.Kaina,
                VykdymoData = pirmas != null && pirmas.VykdymoData >= siandien ? pirmas.VykdymoData : numatytaData,
                PradziosLaikas = pirmas?.PradziosLaikas, Vieta = p.Vieta ?? pirmas?.Vieta,
            });
        }
        u.Biudzetas = dto.Biudzetas;
        Perskaiciuoti(u);
    }
}
