using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Api;

/// <summary>Once an hour: old demos, phones that nobody uses, and photos whose job never came.</summary>
public sealed class Cleanup(IServiceScopeFactory scopes, TimeProvider time, ILogger<Cleanup> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken cancel)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await RunAsync(scope.ServiceProvider.GetRequiredService<AppDb>(), time.GetUtcNow().UtcDateTime, cancel);
            }
            catch (Exception problem) when (!cancel.IsCancellationRequested) { log.LogError(problem, "The cleanup failed"); }
        } while (await timer.WaitForNextTickAsync(cancel));
    }

    public static async Task RunAsync(AppDb db, DateTime now, CancellationToken cancel = default)
    {
        await db.Teams.Where(x => x.IsDemo && x.CreatedAt < now.AddDays(-1)).ExecuteDeleteAsync(cancel);
        await db.Sessions.Where(x => x.UsedAt < now - Tokens.LivesUnused).ExecuteDeleteAsync(cancel);
        await db.Photos.Where(x => x.JobId == null && x.ReceivedAt < now.AddDays(-2)).ExecuteDeleteAsync(cancel);
        await db.Members.Where(x => x.SeenAt < now.AddHours(-1)).ExecuteUpdateAsync(set => set.SetProperty(x => x.Latitude, (double?)null).SetProperty(x => x.Longitude, (double?)null).SetProperty(x => x.SeenAt, (DateTime?)null), cancel);
        await db.HandledActions.Where(x => x.At < now.AddDays(-60)).ExecuteDeleteAsync(cancel);
    }
}
