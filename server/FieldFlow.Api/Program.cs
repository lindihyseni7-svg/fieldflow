using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using FieldFlow.Api;
using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;
using FieldFlow.Api.Jobs;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddDbContext<AppDb>((services, options) => options.UseNpgsql(DatabaseAddress.Read(services.GetRequiredService<IConfiguration>().GetConnectionString("Database")), npgsql => npgsql.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery)).UseSnakeCaseNamingConvention());
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddHttpClient<Places>(http => http.Timeout = TimeSpan.FromSeconds(8));
builder.Services.AddSingleton<Changes>();
builder.Services.AddHostedService<Cleanup>();
builder.Services.AddOpenApi();
// Only for files that are the same for everybody. An answer with a secret in it is better not compressed.
builder.Services.AddResponseCompression(options => { options.EnableForHttps = true; options.MimeTypes = ["text/javascript"]; });
builder.Services.AddAuthentication("token").AddScheme<AuthenticationSchemeOptions, TokenHandler>("token", null);
builder.Services.AddAuthorization();
builder.Services.ConfigureHttpJsonOptions(options => options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false)));
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy.WithOrigins("http://localhost:8081").AllowAnyHeader().AllowAnyMethod()));
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.OnRejected = async (context, cancel) => await context.HttpContext.Response.WriteAsJsonAsync(new { detail = "That was too often. Wait a minute." }, cancel);
    // The pages of customers, who have no account.
    options.AddPolicy("customer", http => RateLimitPartition.GetFixedWindowLimiter(http.Connection.RemoteIpAddress?.ToString() ?? "", _ => new() { Window = TimeSpan.FromMinutes(1), PermitLimit = 8 }));
    options.AddPolicy("places", http => RateLimitPartition.GetFixedWindowLimiter(http.Connection.RemoteIpAddress?.ToString() ?? "", _ => new() { Window = TimeSpan.FromMinutes(1), PermitLimit = 20 }));
    options.AddPolicy("sign-in", http => RateLimitPartition.GetFixedWindowLimiter(http.Connection.RemoteIpAddress?.ToString() ?? "", _ => new() { Window = TimeSpan.FromMinutes(1), PermitLimit = http.RequestServices.GetRequiredService<IConfiguration>().GetValue("App:SignInsPerMinute", 10) }));
});
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

var app = builder.Build();
if (app.Configuration.GetValue<bool>("App:BehindProxy")) app.UseForwardedHeaders();
app.UseExceptionHandler(errors => errors.Run(async http =>
{
    var problem = http.Features.Get<IExceptionHandlerFeature>()?.Error;
    http.Response.StatusCode = problem switch { Problem known => known.Status, BadHttpRequestException bad => bad.StatusCode, _ => 500 };
    await http.Response.WriteAsJsonAsync(new { detail = problem is Problem ? problem.Message : http.Response.StatusCode < 500 ? "Please check what you wrote." : "Something went wrong here. Try it again." });
}));
app.Use((http, next) =>
{
    var headers = http.Response.Headers;
    headers.XContentTypeOptions = "nosniff";
    headers.XFrameOptions = "DENY";
    headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    // Styles are written into the page by React Native. Photos that wait on the phone are "data:" and "blob:".
    headers.ContentSecurityPolicy = "default-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; connect-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'";
    return next();
});
app.UseResponseCompression();
app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    // The names of these files change with their content. The page itself has to be asked for each time.
    OnPrepareResponse = context => context.Context.Response.Headers.CacheControl = context.Context.Request.Path.StartsWithSegments("/_expo") || context.Context.Request.Path.StartsWithSegments("/assets") ? "public, max-age=31536000, immutable" : "no-cache",
});
if (app.Environment.IsDevelopment()) app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.UseChanges();
app.MapGet("/health", async (AppDb db, CancellationToken cancel) => { await db.Teams.AnyAsync(cancel); return new { Status = "ok" }; });
app.MapOpenApi("/api/description");
app.MapAccounts();
app.MapSync();
app.MapJobs();
app.MapLive();
app.MapAssets();
app.MapRequests();
app.MapPlaces();
app.MapReport();
app.Map("/api/{**rest}", () => Results.Json(new { detail = "There is nothing at this address." }, statusCode: 404));
app.MapFallbackToFile("index.html");

await using (var scope = app.Services.CreateAsyncScope()) await scope.ServiceProvider.GetRequiredService<AppDb>().Database.MigrateAsync();
await app.RunAsync();

public partial class Program;
