namespace LavonuRojus.Models;

/// <summary>Tvarkaraščių failai – an exported schedule file (DB schema, 4-2 pav.).</summary>
public class TvarkarascioFailas
{
    public int Id { get; set; }
    /// <summary>true = PDF, false = Excel.</summary>
    public bool Tipas { get; set; }
    public DateOnly SukurimoData { get; set; }
    public string Pavadinimas { get; set; } = "";
    /// <summary>File size in kB.</summary>
    public double Dydis { get; set; }

    public int NaudotojasId { get; set; }
    public Naudotojas? Naudotojas { get; set; }
    public List<TvarkarascioPaslauga> Paslaugos { get; set; } = new();
}

/// <summary>Tvarkaraščių paslaugos – which ordered services were put into an exported schedule.</summary>
public class TvarkarascioPaslauga
{
    public int Id { get; set; }
    public int TvarkarascioFailasId { get; set; }
    public TvarkarascioFailas? TvarkarascioFailas { get; set; }
    public int PaslaugosUzsakymasId { get; set; }
    public PaslaugosUzsakymas? PaslaugosUzsakymas { get; set; }
}
