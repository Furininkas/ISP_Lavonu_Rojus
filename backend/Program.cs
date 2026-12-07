using System.Text.Json.Serialization;
using LavonuRojus.Data;
using LavonuRojus.Models;
using LavonuRojus.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls("http://localhost:5000");

builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Default")));

builder.Services.AddControllers().AddJsonOptions(o =>
{
    o.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
    o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

// Cookie login. The frontend calls the API through the Next.js proxy (/api/*),
// so the cookie is first-party for localhost:3000.
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "lr_auth";
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Lax;
        o.ExpireTimeSpan = TimeSpan.FromDays(7);
        o.SlidingExpiration = true;
        // an API must answer 401/403, not redirect to a login page
        o.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = 401; return Task.CompletedTask; };
        o.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = 403; return Task.CompletedTask; };
    });
builder.Services.AddAuthorization();

builder.Services.AddScoped<IPasswordHasher<Naudotojas>, PasswordHasher<Naudotojas>>();
builder.Services.AddScoped<UzsakymoSkaiciuokle>();
builder.Services.AddScoped<PriminimuServisas>();
builder.Services.AddSingleton<ElPastoSiuntejas>();
builder.Services.AddHostedService<PriminimuLaikmatis>();
builder.Services.AddHttpClient<ZemelapioTiekejas>(c =>
{
    c.Timeout = TimeSpan.FromSeconds(15);
    // OSM services require an identifying User-Agent
    c.DefaultRequestHeaders.UserAgent.ParseAdd("LavonuRojus-ISP/1.0");
});

builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins("http://localhost:3000").AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();
    DbSeeder.Seed(db, scope.ServiceProvider.GetRequiredService<IPasswordHasher<Naudotojas>>());
}

app.UseSwagger();
app.UseSwaggerUI();
app.UseCors();
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();
