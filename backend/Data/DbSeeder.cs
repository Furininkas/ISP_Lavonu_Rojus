using LavonuRojus.Models;
using Microsoft.AspNetCore.Identity;

namespace LavonuRojus.Data;

/// <summary>
/// Fills an empty database with demo data so every screen has something to show.
/// Demo logins are listed in README.md. Runs only when there are no users yet.
/// </summary>
public static class DbSeeder
{
    public const string DemoSlaptazodis = "Demo1234!";

    public static void Seed(AppDbContext db, IPasswordHasher<Naudotojas> hasher)
    {
        if (db.Naudotojai.Any()) return;

        var today = DateOnly.FromDateTime(DateTime.Today);

        Naudotojas User(string vardas, string pavarde, string slapyvardis, string email, NaudotojoTipas tipas)
        {
            var n = new Naudotojas
            {
                Vardas = vardas, Pavarde = pavarde, Slapyvardis = slapyvardis, ElPastas = email,
                Tipas = tipas, TelefonoNr = "+370 600 00 000", Adresas = "Kaunas, Lietuva",
            };
            n.Slaptazodis = hasher.HashPassword(n, DemoSlaptazodis);
            return n;
        }

        var klientas = User("Rūta", "Kazlauskaitė", "ruta", "klientas@lavonurojus.lt", NaudotojoTipas.Klientas);
        var darbuotojas = User("Tomas", "Petraitis", "tomas", "darbuotojas@lavonurojus.lt", NaudotojoTipas.Darbuotojas);
        var tiekejoPaskyra = User("Inga", "Jonaitienė", "inga", "tiekejas@lavonurojus.lt", NaudotojoTipas.Tiekejas);
        db.Naudotojai.AddRange(klientas, darbuotojas, tiekejoPaskyra);

        var ramybe = new Tiekejas
        {
            Pavadinimas = "UAB Ramybės sodas", Adresas = "Vilnius", ImonesKodas = "304512345",
            TelefonoNr = "+370 611 11 111", ElPastas = "info@ramybes-sodas.lt", Naudotojas = tiekejoPaskyra,
        };
        var atminimas = new Tiekejas
        {
            Pavadinimas = "MB Atminimo dirbtuvės", Adresas = "Kaunas", ImonesKodas = "305998877",
            TelefonoNr = "+370 622 22 222", ElPastas = "labas@atminimo-dirbtuves.lt",
        };
        db.Tiekejai.AddRange(ramybe, atminimas);

        var paslaugos = new[]
        {
            new Paslauga { Pavadinimas = "Atsisveikinimo planas", Tipas = "Konsultacija", Kaina = 95, TrukmeMin = 60, Vieta = "Kaunas, Laisvės al. 10", Aprasymas = "Konsultacija ir svarbiausių ceremonijos sprendimų suderinimas vienoje vietoje.", Tiekejas = ramybe },
            new Paslauga { Pavadinimas = "Palaikų transportavimas", Tipas = "Transportas", Kaina = 140, TrukmeMin = 120, Vieta = "Vilnius, Gedimino pr. 1", Aprasymas = "Transporto maršruto ir laiko suderinimas pagal jūsų pasirinktą vietą.", Tiekejas = ramybe },
            new Paslauga { Pavadinimas = "Ekonominis transportavimas", Tipas = "Transportas", Kaina = 110, TrukmeMin = 120, Vieta = "Kaunas, Savanorių pr. 5", Aprasymas = "Palaikų pervežimas standartiniu automobiliu.", Tiekejas = atminimas },
            new Paslauga { Pavadinimas = "Atsisveikinimo ceremonija", Tipas = "Ceremonija", Kaina = 250, TrukmeMin = 180, Vieta = "Vilnius, Antakalnio g. 2", Aprasymas = "Ceremonijos salė, vedėjas ir muzikinis apipavidalinimas.", Tiekejas = ramybe },
            new Paslauga { Pavadinimas = "Kukli ceremonija", Tipas = "Ceremonija", Kaina = 180, TrukmeMin = 120, Vieta = "Kaunas, Kapų g. 3", Aprasymas = "Jauki salė artimiausiems žmonėms.", Tiekejas = atminimas },
            new Paslauga { Pavadinimas = "Atminimo priminimai", Tipas = "Atminimas", Kaina = 25, TrukmeMin = 0, Vieta = null, Aprasymas = "Svarbių datų planas ir ramūs priminimai šeimai.", Tiekejas = atminimas },
        };
        db.Paslaugos.AddRange(paslaugos);

        var prekes = new[]
        {
            new Preke { Pavadinimas = "Atminimo žvakė", Kategorija = "Laidotuvių atributika", Kaina = 12, Likutis = 40, Spalva = "Balta", Aprasas = "Paprasta, ilgo degimo žvakė tyliai atminimo akimirkai.", Tiekejas = atminimas },
            new Preke { Pavadinimas = "Lauko žvakė", Kategorija = "Laidotuvių atributika", Kaina = 8, Likutis = 60, Spalva = "Raudona", Aprasas = "Vėjui atspari žvakė kapavietei.", Tiekejas = atminimas },
            new Preke { Pavadinimas = "Gedulo puokštė", Kategorija = "Gėlių kompozicijos", Kaina = 45, Likutis = 12, Spalva = "Balta", Aprasas = "Sezoninių gėlių kompozicija su juosta ir pasirinktu užrašu.", Tiekejas = ramybe },
            new Preke { Pavadinimas = "Mažas vainikas", Kategorija = "Gėlių kompozicijos", Kaina = 35, Likutis = 8, Spalva = "Žalia", Aprasas = "Kuklus vainikas iš eglišakių ir baltų rožių.", Tiekejas = ramybe },
            new Preke { Pavadinimas = "Atminimo rėmelis", Kategorija = "Atminimo prekės", Kaina = 28, Likutis = 15, Spalva = "Juoda", Aprasas = "Minimalistinis rėmelis nuotraukai ir trumpam prisiminimui.", Tiekejas = atminimas },
            new Preke { Pavadinimas = "Klasikinė urna", Kategorija = "Urnos", Kaina = 89, Likutis = 6, Spalva = "Ruda", Aprasas = "Medinė urna su lakuota apdaila.", Tiekejas = atminimas },
            new Preke { Pavadinimas = "Paprasta urna", Kategorija = "Urnos", Kaina = 59, Likutis = 0, Spalva = "Pilka", Aprasas = "Biologiškai skaidi urna.", Tiekejas = atminimas },
        };
        db.Prekes.AddRange(prekes);

        var velionis = new Velionis
        {
            Vardas = "Antanas", Pavarde = "Kazlauskas", Naudotojas = klientas,
            GimimoData = new DateOnly(1941, 3, 12), MirtiesData = today.AddYears(-1).AddDays(3),
            LaidojimoData = today.AddYears(-1).AddDays(6),
        };
        db.Velioniai.Add(velionis);

        var uzsakymas = new Uzsakymas
        {
            Data = today.AddDays(-2), Naudotojas = klientas, Velionis = velionis,
            Busena = UzsakymoBusena.Patvirtintas, Biudzetas = 400, Pastabos = "Prašome baltų gėlių.",
        };
        uzsakymas.Prekes.Add(new PrekesUzsakymas { Preke = prekes[5], Kiekis = 1 });
        uzsakymas.Prekes.Add(new PrekesUzsakymas { Preke = prekes[2], Kiekis = 1 });
        uzsakymas.Paslaugos.Add(new PaslaugosUzsakymas
        {
            Paslauga = paslaugos[3], Kiekis = 1, VienetoKaina = paslaugos[3].Kaina,
            VykdymoData = today.AddDays(5), PradziosLaikas = "11:00", Vieta = paslaugos[3].Vieta,
        });
        uzsakymas.Paslaugos.Add(new PaslaugosUzsakymas
        {
            Paslauga = paslaugos[1], Kiekis = 1, VienetoKaina = paslaugos[1].Kaina,
            VykdymoData = today.AddDays(5), PradziosLaikas = "09:00", Vieta = paslaugos[1].Vieta,
        });
        uzsakymas.Suma = 89 + 45 + 250 + 140;
        uzsakymas.Pvm = Math.Round(uzsakymas.Suma * 21m / 121m, 2);
        db.Uzsakymai.Add(uzsakymas);

        db.SaveChanges();
    }
}
