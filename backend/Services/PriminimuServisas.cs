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

    public async Task<(int Issiusta, int Klaidos)> Siusti(CancellationToken ct = default)
    {
        var siandien = DateOnly.FromDateTime(DateTime.Today);
        var neissiusti = await db.Priminimai
            .Include(p => p.Velionis).ThenInclude(v => v!.Naudotojas)
            .Where(p => !p.Busena && p.AtminimoData >= siandien)
            .ToListAsync(ct);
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
                    await pastas.Siusti(kam, $"Priminimas: {p.AtminimoPavadinimas}",
                        $"{p.Tekstas}\n\nData: {p.AtminimoData:yyyy-MM-dd}\n\n– UAB „Lavonų rojus“");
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
