using LavonuRojus.Data;
using LavonuRojus.Models;
using Microsoft.EntityFrameworkCore;

namespace LavonuRojus.Services;

/// <summary>
/// "Generuoti priminimus" + included "Išsiųsti priminimus".
/// Creates reminders for anniversaries (birth, death, burial) coming up within <see cref="DienuIki"/> days,
/// then e-mails every unsent reminder to the relative who registered the deceased.
/// Priminimas.Busena: false = not sent yet, true = sent.
/// </summary>
public class PriminimuServisas(AppDbContext db, ElPastoSiuntejas pastas, ILogger<PriminimuServisas> log)
{
    public const int DienuIki = 7;
    const int Bandymai = 3;

    public record Rezultatas(int Sugeneruota, int Issiusta, int Klaidos);

    public async Task<Rezultatas> Vykdyti(CancellationToken ct = default)
    {
        var sugeneruota = await Generuoti(ct);
        var (issiusta, klaidos) = await Siusti(ct);
        return new Rezultatas(sugeneruota, issiusta, klaidos);
    }

    static DateOnly KitosMetines(DateOnly data, DateOnly nuo)
    {
        var d = SaugiData(nuo.Year, data.Month, data.Day);
        return d < nuo ? SaugiData(nuo.Year + 1, data.Month, data.Day) : d;
    }

    // 29 Feb in a non-leap year becomes 28 Feb
    static DateOnly SaugiData(int y, int m, int d) => new(y, m, Math.Min(d, DateTime.DaysInMonth(y, m)));

    public async Task<int> Generuoti(CancellationToken ct = default)
    {
        var siandien = DateOnly.FromDateTime(DateTime.Today);
        var velioniai = await db.Velioniai.Include(v => v.Priminimai).ToListAsync(ct);
        var kiek = 0;
        foreach (var v in velioniai)
        {
            var datos = new List<(string Pavadinimas, DateOnly? Data)>
            {
                ("Gimimo metinės", v.GimimoData), ("Mirties metinės", v.MirtiesData), ("Laidojimo metinės", v.LaidojimoData),
            };
            foreach (var (pav, data) in datos)
            {
                if (data is not { } d) continue;
                var metines = KitosMetines(d, siandien);
                if (metines.DayNumber - siandien.DayNumber > DienuIki) continue;
                var pavadinimas = $"{pav}: {v.Vardas} {v.Pavarde}";
                if (v.Priminimai.Any(p => p.AtminimoData == metines && p.AtminimoPavadinimas == pavadinimas)) continue;
                db.Priminimai.Add(new Priminimas
                {
                    VelionisId = v.Id, Data = siandien, AtminimoData = metines, AtminimoPavadinimas = pavadinimas,
                    Tekstas = $"Artėja {metines:yyyy-MM-dd} – {pav.ToLower()} ({metines.Year - d.Year} m.). Prisiminkime {v.Vardas} {v.Pavarde}.",
                });
                kiek++;
            }
        }
        await db.SaveChangesAsync(ct);
        if (kiek > 0) log.LogInformation("Sugeneruota priminimų: {Kiek}", kiek);
        return kiek;
    }

    /// <summary>Services suggested in every reminder: remembrance / decoration services first, then the cheapest active ones.</summary>
    async Task<List<Paslauga>> Rekomenduojamos(CancellationToken ct)
    {
        var aktyvios = await db.Paslaugos.Include(p => p.Tiekejas).Where(p => p.Busena).ToListAsync(ct);
        string[] tipai = ["Atminimas", "Dekoravimas", "Gėlės"];
        return aktyvios.OrderBy(p => tipai.Contains(p.Tipas) ? 0 : 1).ThenBy(p => p.Kaina).Take(3).ToList();
    }

    /// <summary>The reminder e-mail: the date, information about the deceased and recommended services.</summary>
    static string Laiskas(Priminimas p, List<Paslauga> rekomenduojamos)
    {
        var v = p.Velionis!;
        var gyvenimas = v.GimimoData != null || v.MirtiesData != null
            ? $" ({v.GimimoData?.ToString("yyyy-MM-dd") ?? "?"} – {v.MirtiesData?.ToString("yyyy-MM-dd") ?? "?"})" : "";
        var sb = new System.Text.StringBuilder();
        sb.AppendLine($"Sveiki, {v.Naudotojas!.Vardas},").AppendLine();
        if (!string.IsNullOrWhiteSpace(p.Tekstas)) sb.AppendLine(p.Tekstas).AppendLine();
        sb.AppendLine($"Atminimo data: {p.AtminimoData:yyyy-MM-dd}");
        sb.AppendLine($"Velionis: {v.Vardas} {v.Pavarde}{gyvenimas}");
        if (v.LaidojimoData != null) sb.AppendLine($"Laidojimo data: {v.LaidojimoData:yyyy-MM-dd}");
        if (rekomenduojamos.Count > 0)
        {
            sb.AppendLine().AppendLine("Rekomenduojamos paslaugos:");
            foreach (var r in rekomenduojamos)
                sb.AppendLine($"  • {r.Pavadinimas} – {r.Kaina:0.00} € ({r.Tiekejas?.Pavadinimas})");
            sb.AppendLine("Užsisakyti galite svetainėje: http://localhost:3000/paslaugos");
        }
        sb.AppendLine().Append("– UAB „Lavonų rojus“");
        return sb.ToString();
    }

    public async Task<(int Issiusta, int Klaidos)> Siusti(CancellationToken ct = default)
    {
        var siandien = DateOnly.FromDateTime(DateTime.Today);
        var neissiusti = await db.Priminimai
            .Include(p => p.Velionis).ThenInclude(v => v!.Naudotojas)
            .Where(p => !p.Busena && p.AtminimoData >= siandien)
            .ToListAsync(ct);
        var rekomenduojamos = await Rekomenduojamos(ct);
        int ok = 0, klaidos = 0;
        foreach (var p in neissiusti)
        {
            var kam = p.Velionis?.Naudotojas?.ElPastas;
            if (string.IsNullOrWhiteSpace(kam) || string.IsNullOrWhiteSpace(p.AtminimoPavadinimas))
            {
                log.LogWarning("Priminimo #{Id} duomenys neteisingi – neišsiųsta", p.Id);
                klaidos++;
                continue;
            }
            var issiusta = false;
            for (var bandymas = 1; bandymas <= Bandymai && !issiusta; bandymas++)
            {
                try
                {
                    await pastas.Siusti(kam, $"Priminimas: {p.AtminimoPavadinimas}", Laiskas(p, rekomenduojamos));
                    issiusta = true;
                }
                catch (Exception ex)
                {
                    log.LogWarning(ex, "Priminimo #{Id} siuntimas nepavyko ({Bandymas}/{Viso})", p.Id, bandymas, Bandymai);
                }
            }
            p.Busena = issiusta;
            if (issiusta) ok++; else klaidos++;
        }
        await db.SaveChangesAsync(ct);
        return (ok, klaidos);
    }
}

/// <summary>The "Laikmatis" actor: runs reminder generation at startup and then once a day.</summary>
public class PriminimuLaikmatis(IServiceProvider services, ILogger<PriminimuLaikmatis> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        await Task.Delay(TimeSpan.FromSeconds(5), ct); // let migrations/seed finish
        using var timer = new PeriodicTimer(TimeSpan.FromDays(1));
        do
        {
            try
            {
                using var scope = services.CreateScope();
                await scope.ServiceProvider.GetRequiredService<PriminimuServisas>().Vykdyti(ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "Kasdienis priminimų tikrinimas nepavyko");
            }
        } while (await timer.WaitForNextTickAsync(ct));
    }
}
