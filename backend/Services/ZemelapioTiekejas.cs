using System.Collections.Concurrent;
using System.Globalization;
using System.Text.Json;

namespace LavonuRojus.Services;

/// <summary>
/// The "Žemėlapio tiekėjas" actor: OpenStreetMap Nominatim for geocoding and the public OSRM server
/// for driving routes. Both are free public demo services (no API key; Nominatim allows ~1 request/s).
/// </summary>
public class ZemelapioTiekejas(HttpClient http, ILogger<ZemelapioTiekejas> log)
{
    static readonly ConcurrentDictionary<string, Taskas> Cache = new(StringComparer.OrdinalIgnoreCase);
    static readonly SemaphoreSlim NominatimLock = new(1, 1);

    public record Taskas(string Adresas, double Platuma, double Ilguma);
    public record Atkarpa(Taskas Nuo, Taskas Iki, double AtstumasKm, int TrukmeMin);
    public record Marsrutas(List<Taskas> Taskai, List<Atkarpa> Atkarpos, double AtstumasKm, int TrukmeMin, List<double[]> Geometrija);

    public class ZemelapioKlaida(string message) : Exception(message);

    public async Task<Taskas> Geokoduoti(string adresas, CancellationToken ct)
    {
        if (Cache.TryGetValue(adresas, out var c)) return c;
        await NominatimLock.WaitAsync(ct);
        try
        {
            var url = $"https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=lt&q={Uri.EscapeDataString(adresas)}";
            using var doc = JsonDocument.Parse(await http.GetStringAsync(url, ct));
            await Task.Delay(1100, ct); // usage policy: max 1 request per second
            var arr = doc.RootElement;
            if (arr.GetArrayLength() == 0) throw new ZemelapioKlaida($"Adresas „{adresas}“ nerastas žemėlapyje.");
            var t = new Taskas(adresas,
                double.Parse(arr[0].GetProperty("lat").GetString()!, CultureInfo.InvariantCulture),
                double.Parse(arr[0].GetProperty("lon").GetString()!, CultureInfo.InvariantCulture));
            Cache[adresas] = t;
            return t;
        }
        finally { NominatimLock.Release(); }
    }

    public async Task<Marsrutas> Sudaryti(List<string> vietos, CancellationToken ct)
    {
        try
        {
            var taskai = new List<Taskas>();
            foreach (var v in vietos) taskai.Add(await Geokoduoti(v, ct));

            var coords = string.Join(';', taskai.Select(t => string.Create(CultureInfo.InvariantCulture, $"{t.Ilguma},{t.Platuma}")));
            var url = $"https://router.project-osrm.org/route/v1/driving/{coords}?overview=simplified&geometries=geojson";
            using var doc = JsonDocument.Parse(await http.GetStringAsync(url, ct));
            if (doc.RootElement.GetProperty("code").GetString() != "Ok")
                throw new ZemelapioKlaida("Maršruto tarp nurodytų vietų sudaryti nepavyko.");
            var route = doc.RootElement.GetProperty("routes")[0];
            var legs = route.GetProperty("legs").EnumerateArray().ToList();
            var atkarpos = legs.Select((l, i) => new Atkarpa(taskai[i], taskai[i + 1],
                Math.Round(l.GetProperty("distance").GetDouble() / 1000, 1),
                (int)Math.Round(l.GetProperty("duration").GetDouble() / 60))).ToList();
            var geom = route.GetProperty("geometry").GetProperty("coordinates").EnumerateArray()
                .Select(p => new[] { p[1].GetDouble(), p[0].GetDouble() }).ToList();
            return new Marsrutas(taskai, atkarpos,
                Math.Round(route.GetProperty("distance").GetDouble() / 1000, 1),
                (int)Math.Round(route.GetProperty("duration").GetDouble() / 60), geom);
        }
        catch (ZemelapioKlaida) { throw; }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException or KeyNotFoundException)
        {
            log.LogWarning(ex, "Žemėlapio tiekėjas nepasiekiamas");
            throw new ZemelapioKlaida("Žemėlapio paslauga šiuo metu nepasiekiama. Bandykite vėliau.");
        }
    }
}
