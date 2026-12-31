using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Api.Jobs;

/// <summary>
/// The only way in which a phone reads jobs and reports work. It sends what it did and the last version that it knows,
/// and gets back what changed since then. Sending the same twice is harmless.
/// </summary>
public static class SyncEndpoints
{
    public sealed record Request(long Since, List<FieldAction>? Actions);
    public sealed record Refused(Guid Id, string Reason);
    public sealed record EventAnswer(Guid Id, string By, EventKind Kind, DateTime At, string? Text, double? Latitude, double? Longitude);
    public sealed record PhotoAnswer(Guid Id, string Url);
    public sealed record JobAnswer(Guid Id, int Number, Guid? MemberId, JobStatus Status, JobType Type, bool IsUrgent, bool IsRequest, int Minutes, List<string> Needs, Guid? AssetId, string Title, string Customer, string Address, double? Latitude, double? Longitude, string? Phone, string? Details, DateOnly PlannedFor, TimeOnly? PlannedTime, List<CheckItem> Checklist, List<Material> Materials,
        DateTime? AcceptedAt, DateTime? LeftAt, DateTime? ArrivedAt, WaitsFor? WaitsFor, DateTime? StartedAt, DateTime? DoneAt, string? Summary, string? SignedBy, string? Signature, string Page, int? Stars, string? Opinion, IEnumerable<EventAnswer> Events, IEnumerable<PhotoAnswer> Photos);
    public sealed record MemberAnswer(Guid Id, string Name, Role Role, List<JobType> Skills, List<string> Tools, DateOnly? AwayUntil, double? Latitude, double? Longitude, DateTime? SeenAt);
    public sealed record Answer(long Version, List<JobAnswer> Jobs, List<Guid> Gone, List<Refused> Refused, List<MemberAnswer> Members, List<AssetAnswer> Assets);
    public sealed record AssetAnswer(Guid Id, JobType Type, string Name, string Customer, string Address, string? Serial, DateOnly? InstalledOn, DateOnly? WarrantyUntil, int? EveryMonths, string? Notes);

    private const int MostActions = 100, MostBytes = 1_500_000, MostTeamPhotos = 200;
    private static readonly TimeSpan OldJobs = TimeSpan.FromDays(60);

    public static void MapSync(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/sync", SyncAsync).RequireAuthorization();
        app.MapPut("/api/photos/{id:guid}", UploadAsync).RequireAuthorization();
        app.MapGet("/api/photos/{id:guid}/{key}", async (Guid id, string key, AppDb db, HttpContext http, CancellationToken cancel) =>
        {
            var photo = await db.Photos.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id && x.Key == key, cancel);
            if (photo is null) return Results.NotFound();
            http.Response.Headers.CacheControl = "private, max-age=31536000, immutable";
            return Results.Bytes(photo.Content, photo.ContentType);
        });
    }

    private static async Task<Answer> SyncAsync(Request body, Me me, AppDb db, TimeProvider time, CancellationToken cancel)
    {
        var actions = body.Actions ?? [];
        if (actions.Count > MostActions) throw Problem.BadInput($"A phone can send {MostActions} actions at once.");
        var now = time.GetUtcNow().UtcDateTime;
        var refused = new List<Refused>();
        // One after the other and each in its own transaction, so a refused action doesn't stop the next one.
        foreach (var action in actions) if (await HandleAsync(db, me, action, now, cancel) is { } reason) refused.Add(new(action.Id, reason));

        var version = await db.Teams.Where(x => x.Id == me.TeamId).Select(x => x.Version).SingleAsync(cancel);
        // A phone that knows a higher number than there is has an old copy of another database. It gets everything.
        var since = body.Since > version ? 0 : body.Since;
        var changed = db.Jobs.AsNoTracking().Where(x => x.TeamId == me.TeamId && x.Version > since && x.Version <= version);
        var gone = since > 0 && me.Role == Role.Worker ? await changed.Where(x => x.MemberId != me.Id).Select(x => x.Id).ToListAsync(cancel) : [];
        if (me.Role == Role.Worker) changed = changed.Where(x => x.MemberId == me.Id);
        var oldest = DateOnly.FromDateTime(now - OldJobs);
        if (since == 0) changed = changed.Where(x => x.PlannedFor >= oldest || x.Status == JobStatus.Open || x.Status == JobStatus.Started);
        var jobs = await changed.OrderBy(x => x.PlannedFor).Take(1000).Select(x => new JobAnswer(x.Id, x.Number, x.MemberId, x.Status, x.Type, x.IsUrgent, x.IsRequest, x.Minutes, x.Needs, x.AssetId, x.Title, x.Customer, x.Address, x.Latitude, x.Longitude, x.Phone, x.Details, x.PlannedFor, x.PlannedTime, x.Checklist, x.Materials,
            x.AcceptedAt, x.LeftAt, x.ArrivedAt, x.WaitsFor, x.StartedAt, x.DoneAt, x.Summary, x.SignedBy, x.Signature, "/r/" + x.PageKey, x.Stars, x.Opinion,
            x.Events.OrderBy(e => e.At).ThenBy(e => e.Id).Select(e => new EventAnswer(e.Id, e.MemberName, e.Kind, e.At, e.Text, e.Latitude, e.Longitude)),
            x.Photos.OrderBy(p => p.ReceivedAt).Select(p => new PhotoAnswer(p.Id, "/api/photos/" + p.Id + "/" + p.Key)))).ToListAsync(cancel);
        var members = await db.Members.Where(x => x.TeamId == me.TeamId && (me.Role == Role.Manager || x.Id == me.Id)).OrderBy(x => x.Name).Select(x => new MemberAnswer(x.Id, x.Name, x.Role, x.Skills, x.Tools, x.AwayUntil, x.Latitude, x.Longitude, x.SeenAt)).ToListAsync(cancel);
        // A worker sees only the devices of their own jobs.
        var assets = await db.Assets.Where(x => x.TeamId == me.TeamId && (me.Role == Role.Manager || db.Jobs.Any(job => job.AssetId == x.Id && job.MemberId == me.Id))).OrderBy(x => x.Customer).ThenBy(x => x.Name)
            .Select(x => new AssetAnswer(x.Id, x.Type, x.Name, x.Customer, x.Address, x.Serial, x.InstalledOn, x.WarrantyUntil, x.EveryMonths, x.Notes)).ToListAsync(cancel);
        return new(version, jobs, gone, refused, members, assets);
    }

    private static async Task<string?> HandleAsync(AppDb db, Me me, FieldAction action, DateTime now, CancellationToken cancel)
    {
        db.ChangeTracker.Clear();
        await using var transaction = await db.Database.BeginTransactionAsync(cancel);
        // This locks the team, so the same action from two requests waits here and then finds that it was handled.
        var version = await db.NextVersionAsync(me.TeamId, cancel);
        var before = await db.HandledActions.SingleOrDefaultAsync(x => x.Id == action.Id, cancel);
        if (before is not null) return before.MemberId == me.Id ? before.Refusal : "This action belongs to somebody else.";

        var job = await db.Jobs.Include(x => x.Events).SingleOrDefaultAsync(x => x.Id == action.JobId && x.TeamId == me.TeamId, cancel);
        // Without the pictures themselves, only to count them.
        if (job is not null && action.Kind == ActionKind.Photo && await db.Photos.CountAsync(x => x.JobId == job.Id, cancel) >= Actions.MostPhotos) return await RefuseAsync($"A job can have {Actions.MostPhotos} photos.");
        var photo = action is { Kind: ActionKind.Photo, PhotoId: { } photoId } ? await db.Photos.SingleOrDefaultAsync(x => x.Id == photoId && x.TeamId == me.TeamId, cancel) : null;
        var refusal = job is null ? "This job does not exist any more." : Actions.Apply(job, action, me, now, photo);
        if (refusal is not null) return await RefuseAsync(refusal);
        job!.Version = version;
        // The event has an id from the phone. Without this, EF would think that it exists already.
        foreach (var entry in db.ChangeTracker.Entries<JobEvent>().Where(x => x.Entity.Id == action.Id)) entry.State = EntityState.Added;
        db.HandledActions.Add(new() { Id = action.Id, MemberId = me.Id, At = now });
        await db.SaveChangesAsync(cancel);
        // At the customer, nobody has to know the place any more.
        if (action.Kind is ActionKind.Arrive or ActionKind.Start or ActionKind.Finish) await LiveEndpoints.ForgetPlaceAsync(db, me.Id, cancel);
        await transaction.CommitAsync(cancel);
        return null;

        async Task<string> RefuseAsync(string reason)
        {
            db.ChangeTracker.Clear();
            db.HandledActions.Add(new() { Id = action.Id, MemberId = me.Id, Refusal = reason, At = now });
            await db.SaveChangesAsync(cancel);
            await transaction.CommitAsync(cancel);
            return reason;
        }
    }

    /// <summary>The phone chose the id, so after a broken connection it can send the photo again.</summary>
    private static async Task<IResult> UploadAsync(Guid id, Me me, AppDb db, HttpRequest request, TimeProvider time, CancellationToken cancel)
    {
        if (request.ContentLength > MostBytes) throw new Problem(413, "The photo is too big.");
        using var memory = new MemoryStream();
        var part = new byte[32_768];
        for (int count; (count = await request.Body.ReadAsync(part, cancel)) > 0;)
        {
            memory.Write(part, 0, count);
            if (memory.Length > MostBytes) throw new Problem(413, "The photo is too big.");
        }
        var content = memory.ToArray();
        var type = TypeOf(content) ?? throw Problem.BadInput("This is not a photo.");
        if (await db.Photos.AnyAsync(x => x.Id == id, cancel)) return Results.NoContent();
        if (await db.Photos.CountAsync(x => x.TeamId == me.TeamId, cancel) >= MostTeamPhotos) throw Problem.Conflict($"The team has {MostTeamPhotos} photos, which is the limit.");
        db.Photos.Add(new() { Id = id, TeamId = me.TeamId, MemberId = me.Id, Key = Tokens.Random(16), ContentType = type, Content = content, ReceivedAt = time.GetUtcNow().UtcDateTime });
        try { await db.SaveChangesAsync(cancel); }
        catch (DbUpdateException problem) when (problem.InnerException is Npgsql.PostgresException { SqlState: "23505" }) { /* The same photo came twice at the same moment. */ }
        return Results.NoContent();
    }

    /// <summary>Looks at the content, because the name and the header can lie.</summary>
    public static string? TypeOf(ReadOnlySpan<byte> content) =>
        content.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]) ? "image/jpeg"
        : content.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) ? "image/png"
        : content.Length > 12 && content.StartsWith("RIFF"u8) && content[8..].StartsWith("WEBP"u8) ? "image/webp" : null;
}
