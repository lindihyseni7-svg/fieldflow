using System.ComponentModel.DataAnnotations;
using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Api.Jobs;

/// <summary>What the office does. It needs a connection, because the answer decides what happens next.</summary>
public static class JobEndpoints
{
    public sealed record JobInput([Required, StringLength(120)] string Title, [Required, StringLength(120)] string Customer, [Required, StringLength(200)] string Address, [StringLength(30)] string? Phone, [StringLength(2000)] string? Details,
        DateOnly PlannedFor, TimeOnly? PlannedTime, Guid? MemberId, List<CheckInput>? Checklist);
    public sealed record CheckInput(string? Id, string? Text);
    private const int MostJobs = 1000, MostInDemo = 40;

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
            var job = new Job { TeamId = me.TeamId, Number = last + 1, Title = "", Customer = "", Address = "", Version = version };
            Fill(job, body);
            job.Events.Add(Event(me, EventKind.Created, time));
            db.Jobs.Add(job);
            await db.SaveChangesAsync(cancel);
            await transaction.CommitAsync(cancel);
            return new { job.Id };
        });
        jobs.MapPut("/{id:guid}", (Guid id, JobInput body, Me me, AppDb db, TimeProvider time, CancellationToken cancel) => ChangeAsync(id, me, db, time, EventKind.Changed, async job =>
        {
            await CheckAsync(body, me, db, cancel);
            if (job.Status is JobStatus.Done or JobStatus.Cancelled) throw Problem.Conflict("Open the job again before you change it.");
            Fill(job, body);
        }, cancel));
        jobs.MapPost("/{id:guid}/cancel", (Guid id, Me me, AppDb db, TimeProvider time, CancellationToken cancel) => ChangeAsync(id, me, db, time, EventKind.Cancelled, job =>
        {
            if (job.Status == JobStatus.Done) throw Problem.Conflict("The job is finished already.");
            job.Status = JobStatus.Cancelled;
            return Task.CompletedTask;
        }, cancel));
        jobs.MapPost("/{id:guid}/reopen", (Guid id, Me me, AppDb db, TimeProvider time, CancellationToken cancel) => ChangeAsync(id, me, db, time, EventKind.Reopened, job =>
        {
            if (job.Status is JobStatus.Open or JobStatus.Started) throw Problem.Conflict("The job is open.");
            job.Status = JobStatus.Open;
            (job.StartedAt, job.DoneAt, job.Summary, job.SignedBy, job.Signature, job.ReportKey) = (null, null, null, null, null, null);
            return Task.CompletedTask;
        }, cancel));
    }

    private static async Task CheckAsync(JobInput body, Me me, AppDb db, CancellationToken cancel)
    {
        Problem.Check(body);
        if (body.PlannedFor.Year is < 2020 or > 2100) throw Problem.BadInput("Check the date.");
        if (body.Checklist is { Count: > 30 } || body.Checklist?.Any(x => x.Text?.Length > 200) == true) throw Problem.BadInput("A list can have 30 points with 200 letters each.");
        if (body.MemberId is { } member && !await db.Members.AnyAsync(x => x.Id == member && x.TeamId == me.TeamId, cancel)) throw Problem.BadInput("This person is not in your team.");
    }

    private static void Fill(Job job, JobInput body)
    {
        (job.Title, job.Customer, job.Address) = (body.Title.Trim(), body.Customer.Trim(), body.Address.Trim());
        (job.Phone, job.Details) = (Empty(body.Phone), Empty(body.Details));
        (job.PlannedFor, job.PlannedTime, job.MemberId) = (body.PlannedFor, body.PlannedTime, body.MemberId);
        // A point keeps its id and its tick when only its text changes.
        job.Checklist = [.. (body.Checklist ?? []).Where(x => !string.IsNullOrWhiteSpace(x.Text)).Select(x =>
        {
            var old = job.Checklist.FirstOrDefault(item => item.Id == x.Id);
            return new CheckItem(old?.Id ?? Tokens.Random(6), x.Text!.Trim(), old?.Done ?? false);
        })];
        static string? Empty(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
    }

    private static JobEvent Event(Me me, EventKind kind, TimeProvider time) => new() { Id = Guid.CreateVersion7(), MemberId = me.Id, MemberName = me.Name, Kind = kind, At = time.GetUtcNow().UtcDateTime };

    private static async Task<IResult> ChangeAsync(Guid id, Me me, AppDb db, TimeProvider time, EventKind kind, Func<Job, Task> change, CancellationToken cancel)
    {
        me.MustBeManager();
        await using var transaction = await db.Database.BeginTransactionAsync(cancel);
        var version = await db.NextVersionAsync(me.TeamId, cancel);
        var job = await db.Jobs.SingleOrDefaultAsync(x => x.Id == id && x.TeamId == me.TeamId, cancel) ?? throw Problem.NotFound();
        await change(job);
        job.Version = version;
        var happened = Event(me, kind, time);
        db.Events.Add(new() { Id = happened.Id, JobId = job.Id, MemberId = happened.MemberId, MemberName = happened.MemberName, Kind = kind, At = happened.At });
        await db.SaveChangesAsync(cancel);
        await transaction.CommitAsync(cancel);
        return Results.NoContent();
    }
}
