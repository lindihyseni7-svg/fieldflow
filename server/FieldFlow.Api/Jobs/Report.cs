using System.Globalization;
using System.Net;
using System.Text;
using FieldFlow.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Api.Jobs;

/// <summary>The page that the customer gets. It is plain HTML, so it opens everywhere and prints on one sheet.</summary>
public static class Report
{
    public static void MapReport(this IEndpointRouteBuilder app) => app.MapGet("/r/{key}", async (string key, AppDb db, HttpContext http, CancellationToken cancel) =>
    {
        var job = await db.Jobs.AsNoTracking().Include(x => x.Member).SingleOrDefaultAsync(x => x.ReportKey == key && x.Status == JobStatus.Done, cancel);
        http.Response.Headers["X-Robots-Tag"] = "noindex";
        http.Response.Headers["Referrer-Policy"] = "no-referrer";
        if (job is null) return Results.Content(Page("Report", "<h1>This report is not here</h1><p>The address is wrong, or the job was opened again.</p>"), "text/html; charset=utf-8", statusCode: 404);
        var team = await db.Teams.Where(x => x.Id == job.TeamId).Select(x => x.Name).SingleAsync(cancel);
        var photos = await db.Photos.Where(x => x.JobId == job.Id).OrderBy(x => x.ReceivedAt).Select(x => new { x.Id, x.Key }).ToListAsync(cancel);
        var html = new StringBuilder();
        html.Append($"<p class=team>{Text(team)}</p><h1>{Text(job.Title)}</h1><dl><dt>Customer</dt><dd>{Text(job.Customer)}</dd><dt>Address</dt><dd>{Text(job.Address)}</dd><dt>Date</dt><dd>{job.DoneAt!.Value.ToString("d MMMM yyyy", CultureInfo.InvariantCulture)}</dd>");
        html.Append($"<dt>Time at work</dt><dd>{Duration(job.DoneAt.Value - job.StartedAt!.Value)}</dd>{(job.Member is null ? "" : $"<dt>Done by</dt><dd>{Text(job.Member.Name)}</dd>")}<dt>Job number</dt><dd>{job.Number}</dd></dl><h2>What was done</h2><p class=text>{Text(job.Summary!)}</p>");
        if (job.Checklist.Count > 0) html.Append("<h2>Checked</h2><ul>").AppendJoin("", job.Checklist.Select(x => $"<li>{(x.Done ? "✓" : "–")} {Text(x.Text)}{(x.Done ? "" : " (not done)")}</li>")).Append("</ul>");
        if (photos.Count > 0) html.Append("<h2>Photos</h2><div class=photos>").AppendJoin("", photos.Select((x, index) => $"<img src=\"/api/photos/{x.Id}/{x.Key}\" alt=\"Photo {index + 1} of the work\">")).Append("</div>");
        if (job.SignedBy is not null || job.Signature is not null) html.Append($"<h2>Signed</h2>{(job.Signature is null ? "" : $"<svg viewBox=\"0 0 300 120\" role=img aria-label=Signature><path d=\"{Text(job.Signature)}\"/></svg>")}<p>{Text(job.SignedBy ?? "")}</p>");
        return Results.Content(Page($"{job.Title}, {team}", html.ToString()), "text/html; charset=utf-8");
    });

    private static string Text(string text) => WebUtility.HtmlEncode(text);

    public static string Duration(TimeSpan time) => time.TotalMinutes < 1 ? "Less than a minute" : $"{((int)time.TotalHours > 0 ? $"{(int)time.TotalHours} h " : "")}{(time.Minutes > 0 ? $"{time.Minutes} min" : "")}".TrimEnd();

    private static string Page(string title, string body) => $$"""
        <!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{{Text(title)}}</title><style>
        body{font:16px/1.55 system-ui,sans-serif;color:#15130f;margin:0 auto;padding:2.5rem 1.25rem 4rem;max-width:44rem;border-top:14px solid #ff6a13}
        h1{font-size:2.1rem;line-height:1.1;margin:.2rem 0 1.5rem;text-wrap:balance}h2{font-size:1.15rem;margin:2rem 0 .5rem}.team{font-weight:700;margin:0}
        dl{display:grid;grid-template-columns:auto 1fr;gap:.35rem 1.5rem;border-block:2px solid #15130f;padding:1rem 0;margin:0}dt{color:#5d574c}dd{margin:0;font-weight:600;overflow-wrap:anywhere}
        .text{white-space:pre-line;overflow-wrap:anywhere}ul{list-style:none;padding:0;margin:0}.photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(13rem,1fr));gap:.6rem}img{width:100%;aspect-ratio:4/3;object-fit:cover}
        svg{width:18rem;max-width:100%;border-bottom:2px solid #15130f}path{fill:none;stroke:#15130f;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
        </style></head><body><main>{{body}}</main></body></html>
        """;
}
