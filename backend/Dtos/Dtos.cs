using LavonuRojus.Models;

namespace LavonuRojus.Dtos;

// ---- auth / profile ----
public record RegistracijaDto(
    string Vardas, string Pavarde, string ElPastas, string Slaptazodis,
    string? Slapyvardis, string? TelefonoNr, NaudotojoTipas? Tipas, string? ImonesPavadinimas);

public record PrisijungimasDto(string Prisijungimas, string Slaptazodis);

public record ProfilisDto(
    string Vardas, string Pavarde, string ElPastas, string? Slapyvardis, string? TelefonoNr,
    string? Adresas, DateOnly? GimimoData, string? NaujasSlaptazodis, List<ProfilioVelionisDto>? Velioniai = null);

/// <summary>A deceased person edited together with the profile (Redaguoti profilį); Id == null adds a new one.</summary>
public record ProfilioVelionisDto(int? Id, string Vardas, string Pavarde, DateOnly? GimimoData, DateOnly? MirtiesData, DateOnly? LaidojimoData);

public record NaudotojasView(
    int Id, string Vardas, string Pavarde, string Slapyvardis, string ElPastas, string? TelefonoNr,
    string? Adresas, DateOnly? GimimoData, NaudotojoTipas Tipas, bool Busena, DateOnly SukurimoData,
    DateOnly? PaskutinioPrisijungimoData, int? TiekejasId)
{
    public static NaudotojasView From(Naudotojas n, int? tiekejasId = null) => new(
        n.Id, n.Vardas, n.Pavarde, n.Slapyvardis, n.ElPastas, n.TelefonoNr, n.Adresas, n.GimimoData,
        n.Tipas, n.Busena, n.SukurimoData, n.PaskutinioPrisijungimoData, tiekejasId);
}

// ---- catalogue ----
public record PrekeDto(
    string Pavadinimas, decimal Kaina, int Likutis, string? Kategorija, string? Aprasas,
    string? Spalva, int TiekejasId);

public record PaslaugaDto(
    string Pavadinimas, string? Tipas, decimal Kaina, int TrukmeMin, string? Vieta, string? Aprasymas,
    bool? Busena);

public record PaslaugosKurimasDto(int? TiekejasId, List<PaslaugaDto> Paslaugos);

public record LikutisView(int PrekeId, string Pavadinimas, int Likutis, int Rezervuota, int Laisva, bool Pasibaige);

// ---- deceased ----
public record VelionisDto(
    string Vardas, string Pavarde, DateOnly? GimimoData, DateOnly? MirtiesData, DateOnly? LaidojimoData);

// ---- orders ----
public record PrekesEiluteDto(int PrekeId, int Kiekis);

public record PaslaugosEiluteDto(int PaslaugaId, int Kiekis, DateOnly VykdymoData, string? PradziosLaikas, string? Vieta);

public record UzsakymasDto(
    int? VelionisId, VelionisDto? NaujasVelionis, decimal? Biudzetas, string? Pastabos,
    List<PrekesEiluteDto> Prekes, List<PaslaugosEiluteDto> Paslaugos);

public record BusenaDto(UzsakymoBusena Busena);

public record PirkejoDuomenysDto(string Vardas, string ElPastas, string Adresas, string? ImonesKodas);

/// <summary>Optimizuoti užsakymo kainą, step 3: budget plus the chosen goods categories / service types.</summary>
public record OptimizavimoUzklausaDto(decimal? Biudzetas, List<string>? PrekiuKategorijos, List<string>? PaslauguTipai);

/// <summary>Step 9: the variant the client picked (one item per chosen category).</summary>
public record VariantoPasirinkimasDto(decimal? Biudzetas, List<int> Prekes, List<int> Paslaugos);

// ---- route ----
public record MarsrutoUzklausaDto(int? UzsakymasId, List<string> Vietos);

// ---- reminders ----
public record PriminimasDto(int VelionisId, string AtminimoPavadinimas, DateOnly AtminimoData, string? Tekstas);

// ---- admin ----
public record AktyvumasDto(bool Aktyvus);
