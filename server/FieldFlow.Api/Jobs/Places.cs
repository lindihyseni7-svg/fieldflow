using System.Globalization;
using System.Text.Json;
using FieldFlow.Api.Accounts;

namespace FieldFlow.Api.Jobs;

public sealed record Place(string Name, double Latitude, double Longitude);

/// <summary>Finds an address with the free search of OpenStreetMap. Its rules allow one request in a second, so all people wait in one line here.</summary>
public sealed class Places(HttpClient http, IConfiguration settings)
{
    private static readonly SemaphoreSlim Line = new(1);
    private static DateTime last;

    public async Task<List<Place>> FindAsync(string text, CancellationToken cancel)
    {
        if (!await Line.WaitAsync(TimeSpan.FromSeconds(8), cancel)) throw new Problem(503, "Many people look for a place now. Try it again.");
        try
        {
            var wait = last.AddSeconds(1.1) - DateTime.UtcNow;
            if (wait > TimeSpan.Zero) await Task.Delay(wait, cancel);
            last = DateTime.UtcNow;
            using var request = new HttpRequestMessage(HttpMethod.Get, $"https://nominatim.openstreetmap.org/search?format=jsonv2&limit=4&q={Uri.EscapeDataString(text)}");
            request.Headers.UserAgent.ParseAdd(settings["Map:UserAgent"] ?? "FieldFlow/2.0");
            request.Headers.AcceptLanguage.ParseAdd("en");
            using var answer = await http.SendAsync(request, cancel);
            answer.EnsureSuccessStatusCode();
            var found = await answer.Content.ReadFromJsonAsync<JsonElement>(cancel);
            return [.. found.EnumerateArray().Select(x => new Place(x.GetProperty("display_name").GetString()!, Number(x, "lat"), Number(x, "lon")))];
        }
        catch (Exception problem) when (problem is HttpRequestException or JsonException or TaskCanceledException && !cancel.IsCancellationRequested)
        {
            throw new Problem(502, "The map does not answer. You can save the job without a place.");
        }
        finally { Line.Release(); }
        static double Number(JsonElement x, string name) => double.Parse(x.GetProperty(name).GetString()!, CultureInfo.InvariantCulture);
    }
}

public static class PlaceEndpoints
{
    public static void MapPlaces(this IEndpointRouteBuilder app) => app.MapGet("/api/places", async (string q, Me me, Places places, CancellationToken cancel) =>
    {
        me.MustBeManager();
        return q.Trim().Length is < 3 or > 200 ? throw Problem.BadInput("Write the address first.") : await places.FindAsync(q.Trim(), cancel);
    }).RequireAuthorization().RequireRateLimiting("places");
}
