using System.Net.Mail;

namespace LavonuRojus.Services;

/// <summary>
/// The "El. pašto sistema" actor. With Smtp:Host configured it sends real mail;
/// otherwise each message is written as an .eml file to App_Data/laiskai (open it with any mail client).
/// </summary>
public class ElPastoSiuntejas(IConfiguration config, IWebHostEnvironment env, ILogger<ElPastoSiuntejas> log)
{
    public string Aplankas => Path.Combine(env.ContentRootPath, "App_Data", "laiskai");

    public async Task Siusti(string kam, string tema, string tekstas)
    {
        var from = config["Smtp:From"] ?? "priminimai@lavonurojus.lt";
        using var msg = new MailMessage(from, kam, tema, tekstas);
        using var client = new SmtpClient();
        var host = config["Smtp:Host"];
        if (string.IsNullOrWhiteSpace(host))
        {
            Directory.CreateDirectory(Aplankas);
            client.DeliveryMethod = SmtpDeliveryMethod.SpecifiedPickupDirectory;
            client.PickupDirectoryLocation = Aplankas;
        }
        else
        {
            client.Host = host;
            client.Port = config.GetValue("Smtp:Port", 587);
            client.EnableSsl = config.GetValue("Smtp:Ssl", true);
            var user = config["Smtp:User"];
            if (!string.IsNullOrEmpty(user)) client.Credentials = new System.Net.NetworkCredential(user, config["Smtp:Password"]);
        }
        await client.SendMailAsync(msg);
        log.LogInformation("Išsiųstas laiškas {Kam}: {Tema}", kam, tema);
    }
}
