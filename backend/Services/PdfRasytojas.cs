using System.Globalization;
using System.Text;

namespace LavonuRojus.Services;

/// <summary>
/// Minimal PDF writer (no external packages), used for the invoice and schedule PDFs.
/// Uses the standard Helvetica fonts with a custom encoding so Lithuanian letters (ą, č, ę, ė, į, š, ų, ū, ž) work.
/// Coordinates are in points from the top-left corner of the page.
/// </summary>
public class PdfRasytojas
{
    public const float A4Plotis = 595, A4Aukstis = 842;
    public float Plotis { get; }
    public float Aukstis { get; }
    public float Parastes { get; } = 48;
    /// <summary>Current vertical position (from the top) used by the flowing helpers.</summary>
    public float Y { get; set; }

    readonly List<StringBuilder> puslapiai = new();
    StringBuilder P => puslapiai[^1];
    static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

    public PdfRasytojas(bool gulscias = false)
    {
        (Plotis, Aukstis) = gulscias ? (A4Aukstis, A4Plotis) : (A4Plotis, A4Aukstis);
        NaujasPuslapis();
    }

    public void NaujasPuslapis() { puslapiai.Add(new StringBuilder()); Y = Parastes; }

    /// <summary>Starts a new page when fewer than <paramref name="reikia"/> points are left.</summary>
    public bool Vietos(float reikia)
    {
        if (Y + reikia <= Aukstis - Parastes) return false;
        NaujasPuslapis();
        return true;
    }

    // ---------------- drawing ----------------

    public enum Lygiavimas { Kaire, Centras, Desine }

    public void Tekstas(float x, float y, string tekstas, float dydis = 10, bool storas = false,
        Lygiavimas lyg = Lygiavimas.Kaire, (float r, float g, float b)? spalva = null)
    {
        var plotis = TekstoPlotis(tekstas, dydis, storas);
        if (lyg == Lygiavimas.Desine) x -= plotis; else if (lyg == Lygiavimas.Centras) x -= plotis / 2;
        var (r, g, b) = spalva ?? (0.13f, 0.12f, 0.16f);
        P.Append($"BT {F(r)} {F(g)} {F(b)} rg /{(storas ? "F2" : "F1")} {F(dydis)} Tf {F(x)} {F(Aukstis - y - dydis * 0.8f)} Td <");
        foreach (var c in tekstas) P.Append(Koduoti(c).ToString("X2"));
        P.Append("> Tj ET\n");
    }

    public void Linija(float x1, float y1, float x2, float y2, float storis = 0.6f, float pilka = 0.8f) =>
        P.Append($"{F(pilka)} G {F(storis)} w {F(x1)} {F(Aukstis - y1)} m {F(x2)} {F(Aukstis - y2)} l S\n");

    public void Staciakampis(float x, float y, float w, float h, (float r, float g, float b) spalva) =>
        P.Append($"{F(spalva.r)} {F(spalva.g)} {F(spalva.b)} rg {F(x)} {F(Aukstis - y - h)} {F(w)} {F(h)} re f\n");

    /// <summary>Splits text into lines that fit into <paramref name="plotis"/>.</summary>
    public static List<string> Laužyti(string tekstas, float plotis, float dydis, bool storas = false)
    {
        var eilutes = new List<string>();
        foreach (var pastraipa in (tekstas ?? "").Split('\n'))
        {
            var eil = "";
            foreach (var zodis in pastraipa.Split(' '))
            {
                var bandymas = eil.Length == 0 ? zodis : eil + " " + zodis;
                if (TekstoPlotis(bandymas, dydis, storas) <= plotis || eil.Length == 0) eil = bandymas;
                else { eilutes.Add(eil); eil = zodis; }
            }
            eilutes.Add(eil);
        }
        return eilutes;
    }

    // ---------------- table ----------------

    public record Stulpelis(string Pavadinimas, float Plotis, Lygiavimas Lyg = Lygiavimas.Kaire);

    /// <summary>Draws a table from the current <see cref="Y"/>, wrapping cells and repeating the header on new pages.</summary>
    public void Lentele(IReadOnlyList<Stulpelis> stulpeliai, IEnumerable<IReadOnlyList<string>> eilutes, float dydis = 9)
    {
        const float tarpas = 5;
        var x0 = Parastes;
        var plotis = stulpeliai.Sum(s => s.Plotis);
        void Antraste()
        {
            Staciakampis(x0, Y, plotis, dydis + 2 * tarpas + 2, (0.15f, 0.13f, 0.19f));
            var x = x0;
            foreach (var s in stulpeliai)
            {
                var tx = s.Lyg == Lygiavimas.Desine ? x + s.Plotis - tarpas : x + tarpas;
                Tekstas(tx, Y + tarpas + 1, s.Pavadinimas, dydis - 0.5f, true, s.Lyg == Lygiavimas.Desine ? Lygiavimas.Desine : Lygiavimas.Kaire, (0.97f, 0.95f, 0.91f));
                x += s.Plotis;
            }
            Y += dydis + 2 * tarpas + 2;
        }
        Antraste();
        var nr = 0;
        foreach (var eilute in eilutes)
        {
            var langeliai = stulpeliai.Select((s, i) => Laužyti(i < eilute.Count ? eilute[i] : "", s.Plotis - 2 * tarpas, dydis)).ToList();
            var aukstis = langeliai.Max(l => l.Count) * (dydis + 3) + 2 * tarpas - 3;
            if (Vietos(aukstis)) Antraste();
            if (nr++ % 2 == 1) Staciakampis(x0, Y, plotis, aukstis, (0.97f, 0.96f, 0.93f));
            var x = x0;
            for (var i = 0; i < stulpeliai.Count; i++)
            {
                var s = stulpeliai[i];
                for (var k = 0; k < langeliai[i].Count; k++)
                {
                    var tx = s.Lyg == Lygiavimas.Desine ? x + s.Plotis - tarpas : x + tarpas;
                    Tekstas(tx, Y + tarpas + k * (dydis + 3), langeliai[i][k], dydis, false, s.Lyg == Lygiavimas.Desine ? Lygiavimas.Desine : Lygiavimas.Kaire);
                }
                x += s.Plotis;
            }
            Y += aukstis;
            Linija(x0, Y, x0 + plotis, Y, 0.4f, 0.85f);
        }
    }

    // ---------------- output ----------------

    public byte[] Baigti(string pavadinimas)
    {
        // page numbers
        for (var i = 0; i < puslapiai.Count; i++)
        {
            var sb = puslapiai[i];
            var tekstas = $"{i + 1} / {puslapiai.Count}";
            var x = Plotis - Parastes - TekstoPlotis(tekstas, 8, false);
            sb.Append($"BT 0.45 0.43 0.47 rg /F1 8 Tf {F(x)} {F(Parastes / 2)} Td <");
            foreach (var c in tekstas) sb.Append(Koduoti(c).ToString("X2"));
            sb.Append("> Tj ET\n");
        }

        var objektai = new List<string>();
        int Prideti(string o) { objektai.Add(o); return objektai.Count; }
        var skirtumai = new StringBuilder();
        foreach (var (kodas, vardas) in Specialus.Select((s, i) => (128 + i, s.Vardas))) skirtumai.Append($" {kodas} /{vardas}");
        var enc = Prideti($"<< /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [{skirtumai.ToString().Trim()}] >>");
        var f1 = Prideti($"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding {enc} 0 R >>");
        var f2 = Prideti($"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding {enc} 0 R >>");
        var pagesId = objektai.Count + 1 + puslapiai.Count * 2;
        var kids = new List<int>();
        foreach (var sb in puslapiai)
        {
            var turinys = sb.ToString();
            var c = Prideti($"<< /Length {Encoding.ASCII.GetByteCount(turinys)} >>\nstream\n{turinys}endstream");
            kids.Add(Prideti($"<< /Type /Page /Parent {pagesId} 0 R /MediaBox [0 0 {F(Plotis)} {F(Aukstis)}] " +
                             $"/Resources << /Font << /F1 {f1} 0 R /F2 {f2} 0 R >> >> /Contents {c} 0 R >>"));
        }
        Prideti($"<< /Type /Pages /Kids [{string.Join(" ", kids.Select(k => $"{k} 0 R"))}] /Count {kids.Count} >>");
        var info = Prideti($"<< /Title ({Ascii(pavadinimas)}) /Producer (UAB Lavonu rojus IS) >>");
        var catalog = Prideti($"<< /Type /Catalog /Pages {pagesId} 0 R >>");

        var ms = new MemoryStream();
        void W(string s) { var b = Encoding.ASCII.GetBytes(s); ms.Write(b); }
        W("%PDF-1.4\n");
        var poslinkiai = new List<long>();
        for (var i = 0; i < objektai.Count; i++) { poslinkiai.Add(ms.Position); W($"{i + 1} 0 obj\n{objektai[i]}\nendobj\n"); }
        var xref = ms.Position;
        W($"xref\n0 {objektai.Count + 1}\n0000000000 65535 f \n");
        foreach (var p in poslinkiai) W($"{p:D10} 00000 n \n");
        W($"trailer\n<< /Size {objektai.Count + 1} /Root {catalog} 0 R /Info {info} 0 R >>\nstartxref\n{xref}\n%%EOF\n");
        return ms.ToArray();
    }

    // ---------------- fonts ----------------

    static string F(float v) => v.ToString("0.##", Inv);
    static string Ascii(string s) => new(s.Select(c => c < 128 && c != '(' && c != ')' && c != '\\' ? c : '-').ToArray());

    /// <summary>Characters outside ASCII, placed at codes 128+ through the /Differences array, with a base width.</summary>
    static readonly (char Simbolis, string Vardas, int Plotis)[] Specialus =
    [
        ('Ą', "Aogonek", 667), ('ą', "aogonek", 556), ('Č', "Ccaron", 722), ('č', "ccaron", 500),
        ('Ę', "Eogonek", 667), ('ę', "eogonek", 556), ('Ė', "Edotaccent", 667), ('ė', "edotaccent", 556),
        ('Į', "Iogonek", 278), ('į', "iogonek", 222), ('Š', "Scaron", 667), ('š', "scaron", 500),
        ('Ų', "Uogonek", 722), ('ų', "uogonek", 556), ('Ū', "Umacron", 722), ('ū', "umacron", 556),
        ('Ž', "Zcaron", 611), ('ž', "zcaron", 500), ('–', "endash", 556), ('—', "emdash", 1000),
        ('„', "quotedblbase", 333), ('“', "quotedblleft", 333), ('”', "quotedblright", 333), ('€', "Euro", 556),
        ('•', "bullet", 350), ('·', "periodcentered", 278), ('×', "multiply", 584), ('é', "eacute", 556),
        ('ä', "adieresis", 556), ('ö', "odieresis", 556), ('ü', "udieresis", 556), ('°', "degree", 400),
    ];

    static readonly Dictionary<char, int> SpecKodai = Specialus.Select((s, i) => (s.Simbolis, i)).ToDictionary(x => x.Simbolis, x => 128 + x.i);

    // Helvetica widths for ASCII 32..126 (1/1000 em)
    static readonly int[] Plociai =
    [
        278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
        556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
        1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
        667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
        333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
        556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
    ];

    static byte Koduoti(char c) =>
        c is >= ' ' and <= '~' ? (byte)c : SpecKodai.TryGetValue(c, out var k) ? (byte)k : (byte)'?';

    public static float TekstoPlotis(string s, float dydis, bool storas)
    {
        float viso = 0;
        foreach (var c in s)
        {
            var k = Koduoti(c);
            viso += k < 128 ? Plociai[k - 32] : Specialus[k - 128].Plotis;
        }
        return viso / 1000f * dydis * (storas ? 1.06f : 1f);
    }
}
