using System.Security.Claims;
using LavonuRojus.Models;

namespace LavonuRojus.Infrastructure;

public static class Roles
{
    public const string Klientas = nameof(NaudotojoTipas.Klientas);
    public const string Darbuotojas = nameof(NaudotojoTipas.Darbuotojas);
    public const string Tiekejas = nameof(NaudotojoTipas.Tiekejas);
}

public static class UserExtensions
{
    public static int Id(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? throw new InvalidOperationException("Naudotojas neprisijungęs"));

    public static bool IsDarbuotojas(this ClaimsPrincipal user) => user.IsInRole(Roles.Darbuotojas);
    public static bool IsTiekejas(this ClaimsPrincipal user) => user.IsInRole(Roles.Tiekejas);
    public static bool IsKlientas(this ClaimsPrincipal user) => user.IsInRole(Roles.Klientas);
}
