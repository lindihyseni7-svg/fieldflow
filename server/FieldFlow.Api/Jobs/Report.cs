using System.Globalization;
using System.Net;
using System.Text;
using FieldFlow.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Api.Jobs;

/// <summary>The page of the customer: first who comes and when, and after the work the report. It is plain HTML, so it opens everywhere and prints on one sheet.</summary>
public static class Report
{
    public static void MapReport(this IEndpointRouteBuilder app)
    {
        app.MapGet("/r/{key}", async (string key, AppDb db, HttpContext http, TimeProvider time, CancellationToken cancel) =>
        {
            http.Response.Headers["X-Robots-Tag"] = "noindex";
            // The address is a secret, so other websites don't hear it. A form needs its own origin.
            http.Response.Headers["Referrer-Policy"] = "same-origin";
            http.Response.Headers.CacheControl = "no-store";
            var job = await db.Jobs.AsNoTracking().Include(x => x.Member).Include(x => x.Events).SingleOrDefaultAsync(x => x.PageKey == key, cancel);
            if (job is null) return Missing();
            var team = await db.Teams.Where(x => x.Id == job.TeamId).Select(x => x.Name).SingleAsync(cancel);
            var photos = await db.Photos.Where(x => x.JobId == job.Id).OrderBy(x => x.ReceivedAt).Select(x => $"/api/photos/{x.Id}/{x.Key}").ToListAsync(cancel);
            return Html($"{job.Title}, {team}", Write(job, team, photos, time.GetUtcNow().UtcDateTime));
        });
        app.MapPost("/r/{key}", async (string key, [FromForm] int stars, [FromForm] string? opinion, AppDb db, TimeProvider time, CancellationToken cancel) =>
        {
            var teamId = await db.Jobs.Where(x => x.PageKey == key).Select(x => (Guid?)x.TeamId).SingleOrDefaultAsync(cancel);
            if (teamId is null) return Results.NotFound();
            await using var transaction = await db.Database.BeginTransactionAsync(cancel);
            var version = await db.NextVersionAsync(teamId.Value, cancel);
            var job = await db.Jobs.SingleAsync(x => x.PageKey == key, cancel);
            // Only once, and only for work that is done.
            if (job.Status == JobStatus.Done && job.Stars is null && stars is >= 1 and <= 5)
            {
                (job.Stars, job.Version) = (stars, version);
                job.Opinion = string.IsNullOrWhiteSpace(opinion) ? null : opinion.Trim()[..Math.Min(500, opinion.Trim().Length)];
                db.Events.Add(new() { Id = Guid.CreateVersion7(), JobId = job.Id, MemberName = job.Customer[..Math.Min(80, job.Customer.Length)], Kind = EventKind.Rated, At = time.GetUtcNow().UtcDateTime, Text = $"{stars}" });
                await db.SaveChangesAsync(cancel);
                await transaction.CommitAsync(cancel);
            }
            return Results.Redirect($"/r/{key}#thanks");
        }).DisableAntiforgery().RequireRateLimiting("customer");
        app.MapPost("/r/{key}/message", async (string key, [FromForm] string? text, AppDb db, TimeProvider time, CancellationToken cancel) =>
        {
            var found = await db.Jobs.Where(x => x.PageKey == key).Select(x => new { x.Id, x.TeamId, x.Customer, x.Status, Count = x.Events.Count(e => e.Kind == EventKind.Message), All = x.Events.Count }).SingleOrDefaultAsync(cancel);
            if (found is null) return Missing();
            text = text?.Trim();
            if (!string.IsNullOrEmpty(text) && text.Length <= 1000 && found.Count < MostMessages && found.All < Actions.MostEvents && found.Status != JobStatus.Cancelled)
            {
                await using var transaction = await db.Database.BeginTransactionAsync(cancel);
                var version = await db.NextVersionAsync(found.TeamId, cancel);
                db.Events.Add(new() { Id = Guid.CreateVersion7(), JobId = found.Id, MemberName = found.Customer[..Math.Min(80, found.Customer.Length)], Kind = EventKind.Message, At = time.GetUtcNow().UtcDateTime, Text = text });
                await db.SaveChangesAsync(cancel);
                await db.Jobs.Where(x => x.Id == found.Id).ExecuteUpdateAsync(set => set.SetProperty(x => x.Version, version), cancel);
                await transaction.CommitAsync(cancel);
            }
            return Results.Redirect($"/r/{key}#talk");
        }).DisableAntiforgery().RequireRateLimiting("customer");
    }

    private const int MostMessages = 30;
    public static IResult Missing() => Html("Not found", "<h1>This page is not here</h1><p>Check the address, or ask the company for a new one.</p>", 404);

    private static string Write(Job job, string team, List<string> photos, DateTime utc)
    {
        var html = new StringBuilder($"<div data-live><p class=team>{Text(team)}</p><h1>{Text(job.Title)}</h1>");
        var worker = job.Member is null ? "Somebody" : Text(job.Member.Name.Split(' ')[0]);
        var time = job.PlannedTime is { } planned ? $" at {planned:HH\\:mm}" : "";
        if (job.IsRequest) html.Append($"<p class=now>Your request has arrived. We look at it and plan the visit.</p><p>You asked for {job.PlannedFor.ToString("dddd, d MMMM", CultureInfo.InvariantCulture)}. Keep this page: it shows when somebody comes.</p>");
        else if (job.Status == JobStatus.Cancelled) html.Append("<p class=now>This visit was cancelled.</p>");
        else
        {
            var step = job.Status switch { JobStatus.Done => 3, JobStatus.Started => 2, _ => job.ArrivedAt is not null ? 2 : job.LeftAt is null ? 0 : 1 };
            var minutes = step == 1 && job is { Latitude: { } toLatitude, Longitude: { } toLongitude, Member: { Latitude: { } latitude, Longitude: { } longitude, SeenAt: { } seen } } && seen > utc.AddMinutes(-10) ? LiveEndpoints.MinutesBetween(latitude, longitude, toLatitude, toLongitude) : 0;
            var now = step switch { 0 => $"{(job.Member is null ? "We come" : $"{worker} comes")} on {job.PlannedFor.ToString("dddd, d MMMM", CultureInfo.InvariantCulture)}{time}.", 1 => $"{worker} is on the way to you{(minutes > 0 ? $", about {minutes} minutes away" : "")}.", 2 => job.Status == JobStatus.Open ? $"{worker} is at your door." : $"{worker} is working on it now.", _ => "The work is done. Thank you!" };
            html.Append($"<p class=now>{(job.WaitsFor switch { WaitsFor.Parts => "We wait for a part. Then the work goes on.", WaitsFor.Customer => "We wait for an answer from you. You can write below.", _ => now })}</p><ol class=steps>").AppendJoin("", new[] { "Planned", "On the way", "With you", "Done" }.Select((name, index) => $"<li{(index <= step ? " class=past" : "")}{(index == step ? " aria-current=step" : "")}>{name}</li>")).Append("</ol>");
        }
        html.Append($"<dl><dt>Customer</dt><dd>{Text(job.Customer)}</dd><dt>Address</dt><dd>{Text(job.Address)}</dd>");
        if (job.Status != JobStatus.Done) return html.Append("</dl>").Append(Talk(job, team)).Append("<p class=small>This page is always up to date. After the work, the report is here.</p>").ToString();

        html.Append($"<dt>Date</dt><dd>{job.DoneAt!.Value.ToString("d MMMM yyyy", CultureInfo.InvariantCulture)}</dd><dt>Time at work</dt><dd>{Duration(job.DoneAt.Value - job.StartedAt!.Value)}</dd>{(job.Member is null ? "" : $"<dt>Done by</dt><dd>{Text(job.Member.Name)}</dd>")}<dt>Job number</dt><dd>{job.Number}</dd></dl><h2>What was done</h2><p class=text>{Text(job.Summary!)}</p>");
        if (job.Checklist.Count > 0) html.Append("<h2>Checked</h2><ul>").AppendJoin("", job.Checklist.Select(x => $"<li>{(x.Done ? "✓" : "–")} {Text(x.Text)}{(x.Done ? "" : " (not done)")}</li>")).Append("</ul>");
        if (job.Materials.Count > 0)
        {
            html.Append("<h2>Material</h2><table><thead><tr><th>Name<th>Amount<th>Price<th>Total</thead><tbody>").AppendJoin("", job.Materials.Select(x => $"<tr><td>{Text(x.Name)}<td>{x.Amount.ToString("0.##", CultureInfo.InvariantCulture)}<td>{Money(x.Price)}<td>{Money(x.Amount * x.Price)}"));
            html.Append($"</tbody><tfoot><tr><th colspan=3>Total<td>{Money(job.Materials.Sum(x => x.Amount * x.Price))}</tfoot></table>");
        }
        if (photos.Count > 0) html.Append("<h2>Photos</h2><div class=photos>").AppendJoin("", photos.Select((address, index) => $"<a href=\"{address}\"><img src=\"{address}\" alt=\"Photo {index + 1} of the work\"></a>")).Append("</div>");
        if (job.SignedBy is not null || job.Signature is not null) html.Append($"<h2>Signed</h2>{(job.Signature is null ? "" : $"<svg viewBox=\"0 0 300 120\" role=img aria-label=Signature><path d=\"{Text(job.Signature)}\"/></svg>")}<p>{Text(job.SignedBy ?? "")}</p>");
        html.Append("</div><section id=thanks class=opinion>");
        if (job.Stars is { } stars) html.Append($"<h2>Your opinion</h2><p class=given role=img aria-label=\"{stars} of 5 stars\">{new string('★', stars)}<span>{new string('★', 5 - stars)}</span></p><p>{(job.Opinion is null ? "Thank you, the team can see it." : Text(job.Opinion))}</p>");
        else
            html.Append("<h2>How was it?</h2><form method=post><fieldset><legend>Stars</legend>").AppendJoin("", Enumerable.Range(1, 5).Reverse().Select(x => $"<input type=radio name=stars id=s{x} value={x} required><label for=s{x}><span>{x} {(x == 1 ? "star" : "stars")}</span></label>"))
                .Append("</fieldset><label for=opinion>What was good, and what was not?</label><textarea id=opinion name=opinion maxlength=500 rows=3></textarea><button>Send to the team</button></form>");
        return html.Append("</section>").Append(Talk(job, team, false)).Append("<p class=small>You can print this page or save it as a PDF.</p>").ToString();
    }

    /// <summary>What the customer and the team have written to each other. In a report that is done, only if there is something.</summary>
    private static string Talk(Job job, string team, bool isInside = true)
    {
        var all = job.Events.Where(x => x.Kind is EventKind.Message or EventKind.Answer).OrderBy(x => x.At).ToList();
        var end = isInside ? "</div>" : "";
        if (job.Status == JobStatus.Cancelled) return end;
        var list = all.Count == 0 ? "" : "<ul class=talk>" + string.Join("", all.Select(x => $"<li{(x.Kind == EventKind.Message ? " class=own" : "")}><b>{(x.Kind == EventKind.Message ? "You" : Text(x.MemberName.Split(' ')[0]))}</b>{Text(x.Text!)}</li>")) + "</ul>";
        return $"<h2 id=talk>Write to {Text(team)}</h2>{list}{end}<form method=post action=\"/r/{job.PageKey}/message\"><label for=text>Your message</label><textarea id=text name=text rows=2 maxlength=1000 required></textarea><button>Send</button></form>";
    }

    private static string Text(string text) => WebUtility.HtmlEncode(text);
    private static string Money(decimal value) => value.ToString("0.00", CultureInfo.InvariantCulture) + " €";

    public static string Duration(TimeSpan time) => time.TotalMinutes < 1 ? "Less than a minute" : $"{((int)time.TotalHours > 0 ? $"{(int)time.TotalHours} h " : "")}{(time.Minutes > 0 ? $"{time.Minutes} min" : "")}".TrimEnd();

    public static IResult Html(string title, string body, int status = 200) => Results.Content($$"""
        <!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script src="/page.js" defer></script><title>{{Text(title)}}</title><style>
        *{box-sizing:border-box}body{font:17px/1.55 Figtree,system-ui,sans-serif;color:#10243a;background:#eaf2f8;margin:0;padding:1.25rem .9rem 3rem}main{max-width:44rem;margin:auto;background:#fff;border-radius:1.5rem;padding:clamp(1.3rem,5vw,2.6rem)}
        h1{font-size:clamp(1.9rem,7vw,2.7rem);line-height:1.08;letter-spacing:-.02em;margin:.2rem 0 1rem;text-wrap:balance}h2{font-size:1.2rem;margin:2.2rem 0 .6rem}.team{font-weight:700;color:#0a58b8;margin:0}
        .now{font-size:1.25rem;font-weight:650;margin:0 0 1.2rem}.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:.4rem;list-style:none;margin:0 0 1.8rem;padding:0;font-size:.85rem;color:#4d6176}.steps li{border-top:7px solid #d7e3ed;padding-top:.45rem}.steps .past{border-color:#0b63ce;color:#10243a}.steps [aria-current]{font-weight:700}
        .steps [aria-current]:not(:last-child){border-image:linear-gradient(90deg,#0b63ce 50%,#8dbcf0) 1}dl{display:grid;grid-template-columns:auto 1fr;gap:.45rem 1.5rem;background:#f2f7fb;border-radius:1rem;padding:1.1rem 1.2rem;margin:0}dt{color:#4d6176}dd{margin:0;font-weight:600;overflow-wrap:anywhere}
        .text{white-space:pre-line;overflow-wrap:anywhere;margin:0}ul{list-style:none;padding:0;margin:0}.photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:.6rem}img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:.9rem}
        table{width:100%;border-collapse:collapse}th,td{text-align:right;padding:.45rem .3rem;border-bottom:1px solid #d7e3ed}th:first-child,td:first-child{text-align:left;overflow-wrap:anywhere}thead{font-size:.85rem;color:#4d6176}tfoot{font-weight:700}tfoot td{text-align:right!important}
        svg{width:18rem;max-width:100%;border-bottom:2px solid #10243a}path{fill:none;stroke:#10243a;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}.small{color:#4d6176;font-size:.9rem;margin:1.8rem 0 0}
        .opinion{background:#fff6dc;border-radius:1.2rem;padding:1.2rem;margin-top:2.2rem}.opinion h2{margin-top:0}.given{font-size:2.2rem;line-height:1;margin:0 0 .6rem;color:#a86a00}.given span{color:#e4d6ad}
        fieldset{border:0;padding:0;margin:0 0 1rem;display:flex;flex-direction:row-reverse;justify-content:flex-end}legend{position:absolute;clip-path:inset(50%)}[type=radio]{position:absolute;opacity:0}fieldset label{cursor:pointer;font-size:2.7rem;line-height:1;padding:0 .15rem;color:#d3c18a;transition:transform .15s}fieldset label::before{content:"★"}fieldset label span{position:absolute;clip-path:inset(50%);font-size:1rem}
        fieldset label:hover,fieldset label:hover~label,input:checked~label{color:#a86a00}fieldset label:hover{transform:scale(1.12)}input:focus-visible+label{outline:3px solid #0b63ce;border-radius:.4rem}
        textarea{width:100%;font:inherit;border:1.5px solid #8a7c50;border-radius:.8rem;padding:.7rem;margin:.3rem 0 .8rem;background:#fff;color:inherit}button{font:inherit;font-weight:700;border:0;border-radius:99px;background:#10243a;color:#fff;padding:.8rem 1.5rem;cursor:pointer}
        input:not([type=radio]){width:100%;font:inherit;border:1.5px solid #7b8fa3;border-radius:.8rem;padding:.7rem;margin:.3rem 0 1rem;background:#fff;color:inherit}form>label{font-weight:700}.ask textarea,[action] textarea{border-color:#7b8fa3}.picks{flex-direction:row;flex-wrap:wrap;gap:.5rem;justify-content:flex-start;margin-bottom:1.3rem}.picks legend{position:static;clip-path:none;font-weight:700;margin-bottom:.5rem}
        fieldset .pick{font-size:1rem;color:inherit;padding:0;position:relative}fieldset .pick::before{content:none}fieldset .pick span{position:static;clip-path:none;display:block;border:1.5px solid #7b8fa3;border-radius:99px;padding:.7rem 1.1rem;font-weight:600}fieldset .pick:hover{color:inherit;transform:none}.pick input:checked+span{background:#0b63ce;border-color:#0b63ce;color:#fff}.pick input:focus-visible+span{outline:3px solid #ffc83d}
        .trap{position:absolute;left:-99rem}.wrong{background:#fde4e1;color:#b3261e;border-radius:.9rem;padding:.8rem 1rem}.talk{display:grid;gap:.5rem;margin-bottom:1rem}.talk li{background:#f2f7fb;border-radius:1.1rem 1.1rem 1.1rem .3rem;padding:.6rem 1rem;justify-self:start;max-width:85%;white-space:pre-line;overflow-wrap:anywhere}.talk b{display:block;font-size:.85rem}.talk .own{background:#dcebfd;border-radius:1.1rem 1.1rem .3rem;justify-self:end}
        @media print{body{background:#fff;padding:0}.opinion,.small,.steps,form,.talk,#talk{display:none} }@media(prefers-reduced-motion:reduce){*{transition:none!important} }
        </style></head><body><main>{{body}}</main></body></html>
        """, "text/html; charset=utf-8", statusCode: status);
}
