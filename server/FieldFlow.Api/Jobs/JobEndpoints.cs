using System.ComponentModel.DataAnnotations;
using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Api.Jobs;

/// <summary>What the office does. It needs a connection, because the answer decides what happens next.</summary>
public static class JobEndpoints
{
    public sealed record JobInput([Required, StringLength(120)] string Title, [Required, StringLength(120)] string Customer, [Required, StringLength(200)] string Address, [StringLength(30)] string? Phone, [StringLength(2000)] string? Details,
        DateOnly PlannedFor, TimeOnly? PlannedTime, Guid? MemberId, List<CheckInput>? Checklist, JobType Type = JobType.Other, bool IsUrgent = false, double? Latitude = null, double? Longitude = null,
        [Range(15, 600, ErrorMessage = "A job takes between 15 minutes and 10 hours.")] int Minutes = 60, List<string>? Needs = null, Guid? AssetId = null);
    public sealed record Move(DateOnly PlannedFor, Guid? MemberId, TimeOnly? PlannedTime = null);
    public sealed record CheckInput(string? Id, string? Text);
    private const int MostJobs = 1000, MostInDemo = 60;

    public static void MapJobs(this IEndpointRouteBuilder app)
    {
        var jobs = app.MapGroup("/api/jobs").RequireAuthorization();
        jobs.MapPost("/", async (JobInput body, Me me, AppDb db, TimeProvider time, CancellationToken cancel) =>
        {
            me.MustBeManager();
            await CheckAsync(body, me, db, cancel);
            await using var transaction = await db.Database.BeginTransactionAsync(cancel);
            var version = await db.NextVersionAsync(me.TeamId, cancel);
            var isDemo = await db.Teams.Where(x => x.Id == me.TeamId).Select(x => x.IsDemo).SingleAsync(cancel);
            var last = await db.Jobs.Where(x => x.TeamId == me.TeamId).MaxAsync(x => (int?)x.Number, cancel) ?? 0;
            if (last >= (isDemo ? MostInDemo : MostJobs)) throw Problem.Conflict("The team has as many jobs as possible.");
            var job = new Job { TeamId = me.TeamId, Number = last + 1, Title = "", Customer = "", Address = "", PageKey = Tokens.Random(16), Version = version };
            await FillAsync(job, body, me, db, cancel);
            var created = Event(me, EventKind.Created, time);
            job.Events.Add(created);
            if (job.MemberId is { } first) job.Events.Add(new() { Id = Guid.CreateVersion7(), MemberId = me.Id, MemberName = me.Name, Kind = EventKind.Assigned, At = created.At.AddMicroseconds(1), Text = await NameAsync(first, db, cancel) });
            db.Jobs.Add(job);
            await db.SaveChangesAsync(cancel);
            await transaction.CommitAsync(cancel);
            return new { job.Id };
        });
        jobs.MapPut("/{id:guid}", (Guid id, JobInput body, Me me, AppDb db, TimeProvider time, CancellationToken cancel) => ChangeAsync(id, me, db, time, EventKind.Changed, async job =>
        {
            await CheckAsync(body, me, db, cancel);
            if (job.Status is JobStatus.Done or JobStatus.Cancelled) throw Problem.Conflict("Open the job again before you change it.");
            await FillAsync(job, body, me, db, cancel);
        }, cancel));
        jobs.MapPost("/{id:guid}/move", (Guid id, Move body, Me me, AppDb db, TimeProvider time, CancellationToken cancel) => ChangeAsync(id, me, db, time, EventKind.Changed, async job =>
        {
            if (job.Status != JobStatus.Open) throw Problem.Conflict("Only a job that has not started can move.");
            await CheckPlanAsync(body.PlannedFor, body.MemberId, me, db, cancel);
            Plan(job, body.PlannedFor, body.PlannedTime ?? job.PlannedTime, body.MemberId);
        }, cancel));
        jobs.MapPost("/{id:guid}/cancel", (Guid id, Me me, AppDb db, TimeProvider time, CancellationToken cancel) => ChangeAsync(id, me, db, time, EventKind.Cancelled, job =>
        {
            if (job.Status == JobStatus.Done) throw Problem.Conflict("The job is finished already.");
            (job.Status, job.WaitsFor, job.IsRequest) = (JobStatus.Cancelled, null, false);
            return Task.CompletedTask;
        }, cancel));
        jobs.MapPost("/{id:guid}/reopen", (Guid id, Me me, AppDb db, TimeProvider time, CancellationToken cancel) => ChangeAsync(id, me, db, time, EventKind.Reopened, job =>
        {
            if (job.Status is JobStatus.Open or JobStatus.Started) throw Problem.Conflict("The job is open.");
            job.Status = JobStatus.Open;
            (job.AcceptedAt, job.ArrivedAt, job.LeftAt, job.StartedAt, job.DoneAt, job.Summary, job.SignedBy, job.Signature, job.Stars, job.Opinion) = (null, null, null, null, null, null, null, null, null, null);
            return Task.CompletedTask;
        }, cancel));
    }

    /// <summary>Somebody else, or another day: then everything on the way there starts again.</summary>
    private static void Plan(Job job, DateOnly day, TimeOnly? at, Guid? memberId)
    {
        if (job.Status == JobStatus.Open && (job.MemberId != memberId || job.PlannedFor != day)) (job.AcceptedAt, job.LeftAt, job.ArrivedAt) = (null, null, null);
        (job.PlannedFor, job.PlannedTime, job.MemberId, job.IsRequest) = (day, at, memberId, false);
    }

    private static Task<string> NameAsync(Guid id, AppDb db, CancellationToken cancel) => db.Members.Where(x => x.Id == id).Select(x => x.Name).SingleAsync(cancel);

    private static async Task CheckAsync(JobInput body, Me me, AppDb db, CancellationToken cancel)
    {
        Problem.Check(body);
        if (body.Checklist is { Count: > 30 } || body.Checklist?.Any(x => x.Text?.Length > 200) == true) throw Problem.BadInput("A list can have 30 points with 200 letters each.");
        if (body.Needs is { Count: > 10 } || body.Needs?.Any(x => x is null || x.Length > 60) == true) throw Problem.BadInput("A job can need 10 things with 60 letters each.");
        if (body.Latitude is < -90 or > 90 || body.Longitude is < -180 or > 180) throw Problem.BadInput("This place is not on the map.");
        await CheckPlanAsync(body.PlannedFor, body.MemberId, me, db, cancel);
    }

    private static async Task CheckPlanAsync(DateOnly day, Guid? memberId, Me me, AppDb db, CancellationToken cancel)
    {
        if (day.Year is < 2020 or > 2100) throw Problem.BadInput("Check the date.");
        if (memberId is { } member && !await db.Members.AnyAsync(x => x.Id == member && x.TeamId == me.TeamId, cancel)) throw Problem.BadInput("This person is not in your team.");
    }

    private static async Task FillAsync(Job job, JobInput body, Me me, AppDb db, CancellationToken cancel)
    {
        if (body.AssetId is { } asset && !await db.Assets.AnyAsync(x => x.Id == asset && x.TeamId == me.TeamId, cancel)) throw Problem.BadInput("This device is not in your list.");
        (job.AssetId, job.Minutes) = (body.AssetId, body.Minutes);
        job.Needs = [.. (body.Needs ?? []).Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim())];
        (job.Title, job.Customer, job.Address) = (body.Title.Trim(), body.Customer.Trim(), body.Address.Trim());
        (job.Phone, job.Details) = (Empty(body.Phone), Empty(body.Details));
        (job.Type, job.IsUrgent) = (body.Type, body.IsUrgent);
        (job.Latitude, job.Longitude) = body is { Latitude: not null, Longitude: not null } ? (body.Latitude, body.Longitude) : (null, null);
        Plan(job, body.PlannedFor, body.PlannedTime, body.MemberId);
        // A point keeps its id and its tick when only its text changes.
        job.Checklist = [.. (body.Checklist ?? []).Where(x => !string.IsNullOrWhiteSpace(x.Text)).Select(x =>
        {
            var old = job.Checklist.FirstOrDefault(item => item.Id == x.Id);
            return new CheckItem(old?.Id ?? Tokens.Random(6), x.Text!.Trim(), old?.Done ?? false);
        })];
        static string? Empty(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
    }

    private static JobEvent Event(Me me, EventKind kind, TimeProvider time, string? text = null) => new() { Text = text, Id = Guid.CreateVersion7(), MemberId = me.Id, MemberName = me.Name, Kind = kind, At = time.GetUtcNow().UtcDateTime };

    private static async Task<IResult> ChangeAsync(Guid id, Me me, AppDb db, TimeProvider time, EventKind kind, Func<Job, Task> change, CancellationToken cancel)
    {
        me.MustBeManager();
        await using var transaction = await db.Database.BeginTransactionAsync(cancel);
        var version = await db.NextVersionAsync(me.TeamId, cancel);
        var job = await db.Jobs.SingleOrDefaultAsync(x => x.Id == id && x.TeamId == me.TeamId, cancel) ?? throw Problem.NotFound();
        var before = job.MemberId;
        await change(job);
        job.Version = version;
        var happened = Event(me, kind, time);
        db.Events.Add(new() { Id = happened.Id, JobId = job.Id, MemberId = happened.MemberId, MemberName = happened.MemberName, Kind = kind, At = happened.At });
        // A new worker gets a message, so this has its own entry.
        if (job.MemberId is { } member && member != before) db.Events.Add(new() { Id = Guid.CreateVersion7(), JobId = job.Id, MemberId = me.Id, MemberName = me.Name, Kind = EventKind.Assigned, At = happened.At.AddMicroseconds(1), Text = await NameAsync(member, db, cancel) });
        await db.SaveChangesAsync(cancel);
        await transaction.CommitAsync(cancel);
        return Results.NoContent();
    }
}
