using System.Globalization;
using static LavonuRojus.Services.PdfRasytojas;

namespace LavonuRojus.Services;

// ---- invoice JSON (sequence diagram "Generuoti sąskaitą faktūrą": the PDF is generated from these data) ----
public record SaskaitosPardavejas(string Pavadinimas, string ImonesKodas, string PvmKodas, string Adresas, string ElPastas);
public record SaskaitosPirkejas(string Vardas, string ElPastas, string Adresas, string? ImonesKodas);
public record SaskaitosEilute(string Pavadinimas, int Kiekis, decimal VienetoKaina, decimal Nuolaida, decimal Suma);
public record SaskaitosDuomenys(
    string SfNumeris, DateOnly Data, DateOnly ApmokejimoTerminas, SaskaitosPardavejas Pardavejas, SaskaitosPirkejas Pirkejas,
    int UzsakymasId, string UzsakymoNumeris, List<SaskaitosEilute> Eilutes, decimal SumaBePvm, decimal Pvm, decimal PvmTarifas, decimal Viso);

public record TvarkarascioEilute(DateOnly Data, string? Laikas, string Paslauga, string? Vieta, int TrukmeMin, string Velionis, string Tiekejas, int UzsakymasId);

/// <summary>PDF templates: invoice and schedule.</summary>
public static class PdfDokumentai
{
    static readonly CultureInfo Lt = CultureInfo.GetCultureInfo("lt-LT");
    static string Eur(decimal v) => v.ToString("#,##0.00", Lt) + " €";
    static readonly (float, float, float) Pilka = (0.42f, 0.39f, 0.45f);
    static readonly (float, float, float) Violetine = (0.36f, 0.24f, 0.53f);

    static void Galva(PdfRasytojas pdf, string pavadinimas, string antraste)
    {
        var x = pdf.Parastes;
        pdf.Tekstas(x, pdf.Y, "UAB „Lavonų rojus“", 9, true, spalva: Violetine);
        pdf.Tekstas(pdf.Plotis - x, pdf.Y, "Laidojimo paslaugų informacinė sistema", 8, spalva: Pilka, lyg: Lygiavimas.Desine);
        pdf.Y += 26;
        pdf.Tekstas(x, pdf.Y, pavadinimas, 22, true);
        pdf.Y += 30;
        pdf.Tekstas(x, pdf.Y, antraste, 10, spalva: Pilka);
        pdf.Y += 22;
        pdf.Linija(x, pdf.Y, pdf.Plotis - x, pdf.Y, 1.2f, 0.15f);
        pdf.Y += 18;
    }

    public static byte[] Saskaita(SaskaitosDuomenys s)
    {
        var pdf = new PdfRasytojas();
        var x = pdf.Parastes;
        var plotis = pdf.Plotis - 2 * x;
        Galva(pdf, "PVM SĄSKAITA FAKTŪRA",
            $"Serija ir Nr. {s.SfNumeris}   ·   Data {s.Data:yyyy-MM-dd}   ·   Apmokėti iki {s.ApmokejimoTerminas:yyyy-MM-dd}");

        // parties
        var y0 = pdf.Y;
        void Salis(float sx, string antraste, string pav, IEnumerable<string> eilutes)
        {
            pdf.Y = y0;
            pdf.Tekstas(sx, pdf.Y, antraste.ToUpperInvariant(), 8, true, spalva: Violetine); pdf.Y += 15;
            pdf.Tekstas(sx, pdf.Y, pav, 11, true); pdf.Y += 16;
            foreach (var e in eilutes.Where(e => !string.IsNullOrWhiteSpace(e))) { pdf.Tekstas(sx, pdf.Y, e, 9.5f); pdf.Y += 13; }
        }
        Salis(x, "Pardavėjas", s.Pardavejas.Pavadinimas,
            [$"Įmonės kodas {s.Pardavejas.ImonesKodas}", $"PVM mokėtojo kodas {s.Pardavejas.PvmKodas}", s.Pardavejas.Adresas, s.Pardavejas.ElPastas]);
        var kaireApacia = pdf.Y;
        Salis(x + plotis / 2, "Pirkėjas", s.Pirkejas.Vardas,
            [string.IsNullOrEmpty(s.Pirkejas.ImonesKodas) ? "" : $"Įmonės kodas {s.Pirkejas.ImonesKodas}", s.Pirkejas.Adresas, s.Pirkejas.ElPastas]);
        pdf.Y = Math.Max(pdf.Y, kaireApacia) + 22;

        pdf.Lentele(
            [new("Nr.", 30), new("Pavadinimas", plotis - 30 - 50 - 75 - 60 - 85), new("Kiekis", 50, Lygiavimas.Desine),
             new("Kaina", 75, Lygiavimas.Desine), new("Nuolaida", 60, Lygiavimas.Desine), new("Suma", 85, Lygiavimas.Desine)],
            s.Eilutes.Select((e, i) => (IReadOnlyList<string>)[(i + 1).ToString(), e.Pavadinimas, e.Kiekis.ToString(), Eur(e.VienetoKaina),
                e.Nuolaida > 0 ? $"{e.Nuolaida:0.##} %" : "–", Eur(e.Suma)]), 9.5f);

        pdf.Vietos(90);
        pdf.Y += 14;
        var kx = pdf.Plotis - x - 220;
        void Suma(string pav, decimal v, bool storas = false)
        {
            pdf.Tekstas(kx, pdf.Y, pav, storas ? 12 : 10, storas);
            pdf.Tekstas(pdf.Plotis - x, pdf.Y, Eur(v), storas ? 12 : 10, storas, Lygiavimas.Desine);
            pdf.Y += storas ? 20 : 16;
        }
        Suma("Suma be PVM", s.SumaBePvm);
        Suma($"PVM {s.PvmTarifas:0.##} %", s.Pvm);
        pdf.Linija(kx, pdf.Y - 3, pdf.Plotis - x, pdf.Y - 3, 0.8f, 0.3f);
        pdf.Y += 4;
        Suma("Iš viso mokėti", s.Viso, true);

        pdf.Y += 24;
        pdf.Tekstas(x, pdf.Y, $"Užsakymas Nr. {s.UzsakymoNumeris}. Sąskaitą apmokėti iki {s.ApmokejimoTerminas:yyyy-MM-dd}.", 9, spalva: Pilka);
        pdf.Y += 13;
        pdf.Tekstas(x, pdf.Y, "Sąskaita faktūra sugeneruota informacinėje sistemoje „Lavonų rojus“ ir galioja be parašo.", 9, spalva: Pilka);
        return pdf.Baigti($"Saskaita {s.SfNumeris}");
    }

    public static byte[] Tvarkarastis(DateOnly nuo, DateOnly iki, IReadOnlyList<TvarkarascioEilute> eilutes, string kas)
    {
        var pdf = new PdfRasytojas(gulscias: true);
        var plotis = pdf.Plotis - 2 * pdf.Parastes;
        Galva(pdf, "Paslaugų tvarkaraštis",
            $"Laikotarpis {nuo:yyyy-MM-dd} – {iki:yyyy-MM-dd}   ·   Paslaugų: {eilutes.Count}   ·   Sudarė {kas}, {DateTime.Now:yyyy-MM-dd HH:mm}");
        pdf.Lentele(
            [new("Data", 68), new("Laikas", 44), new("Paslauga", 150), new("Vieta", plotis - 68 - 44 - 150 - 50 - 120 - 120 - 50),
             new("Trukmė", 50, Lygiavimas.Desine), new("Velionis", 120), new("Tiekėjas", 120), new("Užs.", 50, Lygiavimas.Desine)],
            eilutes.Select(e => (IReadOnlyList<string>)[e.Data.ToString("yyyy-MM-dd"), e.Laikas ?? "–", e.Paslauga, e.Vieta ?? "–",
                $"{e.TrukmeMin} min", e.Velionis, e.Tiekejas, $"#{e.UzsakymasId}"]));
        return pdf.Baigti($"Tvarkarastis {nuo:yyyy-MM-dd} - {iki:yyyy-MM-dd}");
    }
}
