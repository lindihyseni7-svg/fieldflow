using System.Collections.Concurrent;
using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Api.Jobs;

/// <summary>Wakes the phones of a team. It works for one server. With more than one, they would need a message queue between them.</summary>
public sealed class Changes
{
    private readonly ConcurrentDictionary<Guid, TaskCompletionSource> waiting = new();
    public Task NextAsync(Guid team) => waiting.GetOrAdd(team, _ => new(TaskCreationOptions.RunContinuationsAsynchronously)).Task;
    public void Happened(Guid team) { if (waiting.TryRemove(team, out var all)) all.SetResult(); }
}

public static class LiveEndpoints
{
    public sealed record PlaceInput(double Latitude, double Longitude);

    /// <summary>After the answer, because before it the change could still fail.</summary>
    public static void UseChanges(this IApplicationBuilder app) => app.Use(async (http, next) =>
    {
        await next(http);
        if (!HttpMethods.IsGet(http.Request.Method) && http.RequestServices.GetRequiredService<AppDb>().ChangedTeam is { } team) http.RequestServices.GetRequiredService<Changes>().Happened(team);
    });

    public static void MapLive(this IEndpointRouteBuilder app)
    {
        // The phone asks, and gets the answer when something happens. That is faster than asking again and again.
        app.MapGet("/api/wait", async (long since, Me me, AppDb db, Changes changes, CancellationToken cancel) =>
        {
            var next = changes.NextAsync(me.TeamId);
            var version = await db.Teams.Where(x => x.Id == me.TeamId).Select(x => x.Version).SingleAsync(cancel);
            if (version == since) await Task.WhenAny(next, Task.Delay(TimeSpan.FromSeconds(25), cancel));
            return new { IsNew = version != since || next.IsCompleted };
        }).RequireAuthorization();

        app.MapPut("/api/place", async (PlaceInput body, Me me, AppDb db, TimeProvider time, CancellationToken cancel) =>
        {
            if (body.Latitude is < -90 or > 90 || body.Longitude is < -180 or > 180) throw Problem.BadInput("This place is not on the map.");
            // Only between "on my way" and "I am here". The server checks it too, so an old app can't follow anybody.
            if (!await db.Jobs.AnyAsync(x => x.MemberId == me.Id && x.Status == JobStatus.Open && x.LeftAt != null && x.ArrivedAt == null, cancel)) throw Problem.Conflict("You are not on the way to a job.");
            await db.Members.Where(x => x.Id == me.Id).ExecuteUpdateAsync(set => set.SetProperty(x => x.Latitude, body.Latitude).SetProperty(x => x.Longitude, body.Longitude).SetProperty(x => x.SeenAt, time.GetUtcNow().UtcDateTime), cancel);
            db.ChangedTeam = me.TeamId;
            return Results.NoContent();
        }).RequireAuthorization();
        app.MapDelete("/api/place", async (Me me, AppDb db, CancellationToken cancel) =>
        {
            await ForgetPlaceAsync(db, me.Id, cancel);
            db.ChangedTeam = me.TeamId;
            return Results.NoContent();
        }).RequireAuthorization();
    }

    public static Task ForgetPlaceAsync(AppDb db, Guid memberId, CancellationToken cancel) =>
        db.Members.Where(x => x.Id == memberId && x.SeenAt != null).ExecuteUpdateAsync(set => set.SetProperty(x => x.Latitude, (double?)null).SetProperty(x => x.Longitude, (double?)null).SetProperty(x => x.SeenAt, (DateTime?)null), cancel);

    /// <summary>A guess: the straight line, a third longer because of the streets, with 30 km/h.</summary>
    public static int MinutesBetween(double fromLatitude, double fromLongitude, double toLatitude, double toLongitude)
    {
        double Angle(double degrees) => degrees * Math.PI / 180;
        var half = Math.Pow(Math.Sin(Angle(toLatitude - fromLatitude) / 2), 2) + Math.Cos(Angle(fromLatitude)) * Math.Cos(Angle(toLatitude)) * Math.Pow(Math.Sin(Angle(toLongitude - fromLongitude) / 2), 2);
        return Math.Max(2, (int)Math.Ceiling(6371 * 2 * Math.Asin(Math.Sqrt(half)) * 1.33 / 30 * 60));
    }
}
