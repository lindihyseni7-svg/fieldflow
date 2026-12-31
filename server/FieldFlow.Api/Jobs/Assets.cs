using System.ComponentModel.DataAnnotations;
using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Api.Jobs;

public static class AssetEndpoints
{
    public sealed record Input([Required, StringLength(120)] string Name, [Required, StringLength(120)] string Customer, [Required, StringLength(200)] string Address, JobType Type, [StringLength(80)] string? Serial, DateOnly? InstalledOn, DateOnly? WarrantyUntil, [Range(1, 120)] int? EveryMonths, [StringLength(1000)] string? Notes);
    private const int MostAssets = 500;

    public static void MapAssets(this IEndpointRouteBuilder app)
    {
        var assets = app.MapGroup("/api/assets").RequireAuthorization();
        assets.MapPost("/", (Input body, Me me, AppDb db, CancellationToken cancel) => ChangeAsync(me, db, cancel, async () =>
        {
            Problem.Check(body);
            if (await db.Assets.CountAsync(x => x.TeamId == me.TeamId, cancel) >= MostAssets) throw Problem.Conflict($"A team can have {MostAssets} devices.");
            var asset = new Asset { TeamId = me.TeamId, Name = "", Customer = "", Address = "" };
            db.Assets.Add(asset);
            return Fill(asset, body);
        }));
        assets.MapPut("/{id:guid}", (Guid id, Input body, Me me, AppDb db, CancellationToken cancel) => ChangeAsync(me, db, cancel, async () =>
        {
            Problem.Check(body);
            return Fill(await db.Assets.SingleOrDefaultAsync(x => x.Id == id && x.TeamId == me.TeamId, cancel) ?? throw Problem.NotFound(), body);
        }));
        assets.MapDelete("/{id:guid}", (Guid id, Me me, AppDb db, CancellationToken cancel) => ChangeAsync(me, db, cancel, async () =>
        {
            var asset = await db.Assets.SingleOrDefaultAsync(x => x.Id == id && x.TeamId == me.TeamId, cancel) ?? throw Problem.NotFound();
            // The jobs stay. Phones have to hear that they belong to no device now.
            var version = await db.Teams.Where(x => x.Id == me.TeamId).Select(x => x.Version).SingleAsync(cancel);
            await db.Jobs.Where(x => x.AssetId == id).ExecuteUpdateAsync(set => set.SetProperty(x => x.AssetId, (Guid?)null).SetProperty(x => x.Version, version), cancel);
            db.Assets.Remove(asset);
            return asset;
        }));
    }

    private static async Task<object> ChangeAsync(Me me, AppDb db, CancellationToken cancel, Func<Task<Asset>> change)
    {
        me.MustBeManager();
        await using var transaction = await db.Database.BeginTransactionAsync(cancel);
        await db.NextVersionAsync(me.TeamId, cancel);
        var asset = await change();
        await db.SaveChangesAsync(cancel);
        await transaction.CommitAsync(cancel);
        return new { asset.Id };
    }

    private static Asset Fill(Asset asset, Input body)
    {
        (asset.Name, asset.Customer, asset.Address, asset.Type) = (body.Name.Trim(), body.Customer.Trim(), body.Address.Trim(), body.Type);
        (asset.Serial, asset.Notes) = (string.IsNullOrWhiteSpace(body.Serial) ? null : body.Serial.Trim(), string.IsNullOrWhiteSpace(body.Notes) ? null : body.Notes.Trim());
        (asset.InstalledOn, asset.WarrantyUntil, asset.EveryMonths) = (body.InstalledOn, body.WarrantyUntil, body.EveryMonths);
        return asset;
    }
}
