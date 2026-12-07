using System.Text.Json.Serialization;

namespace LavonuRojus.Models;

public class Naudotojas
{
    public int Id { get; set; }
    public string Vardas { get; set; } = "";
    public string Pavarde { get; set; } = "";
    public string Slapyvardis { get; set; } = "";
    [JsonIgnore] public string Slaptazodis { get; set; } = "";
    public DateOnly? GimimoData { get; set; }
    public string ElPastas { get; set; } = "";
    public string? TelefonoNr { get; set; }
    public NaudotojoTipas Tipas { get; set; }
    public string? AsmKodas { get; set; }
    public DateOnly SukurimoData { get; set; } = DateOnly.FromDateTime(DateTime.UtcNow);
    public bool Busena { get; set; } = true;
    public DateOnly? PaskutinioPrisijungimoData { get; set; }
    public string? Adresas { get; set; }

    [JsonIgnore] public List<Velionis> Velioniai { get; set; } = new();
    [JsonIgnore] public List<Uzsakymas> Uzsakymai { get; set; } = new();
}
