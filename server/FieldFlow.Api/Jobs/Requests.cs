using System.ComponentModel.DataAnnotations;
using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Api.Jobs;

/// <summary>The page where a customer asks for a visit. The team puts its address on its website or on an invoice.</summary>
public static class RequestEndpoints
{
    public sealed class Form
    {
        [Required, StringLength(120)] public string? What { get; init; }
        [Required, StringLength(120)] public string? Name { get; init; }
        [Required, StringLength(200)] public string? Address { get; init; }
        [Required, StringLength(30, MinimumLength = 5)] public string? Phone { get; init; }
        [StringLength(1000)] public string? More { get; init; }
        public JobType Type { get; init; } = JobType.Other;
        public DateOnly? Day { get; init; }
        /// <summary>People don't see this field. Programs that fill in every form do.</summary>
        public string? Website { get; init; }
    }
    private const int MostWaiting = 40;

    public static void MapRequests(this IEndpointRouteBuilder app)
    {
        app.MapGet("/t/{key}", async (string key, AppDb db, HttpContext http, TimeProvider time, CancellationToken cancel) =>
        {
            http.Response.Headers["Referrer-Policy"] = "same-origin";
            var team = await db.Teams.AsNoTracking().SingleOrDefaultAsync(x => x.RequestKey == key, cancel);
            return team is null ? Report.Missing() : Page(team, new(), null, time);
        });
        app.MapPost("/t/{key}", async (string key, [FromForm] Form body, AppDb db, TimeProvider time, CancellationToken cancel) =>
        {
            var team = await db.Teams.AsNoTracking().SingleOrDefaultAsync(x => x.RequestKey == key, cancel);
            if (team is null) return Report.Missing();
            var now = time.GetUtcNow().UtcDateTime;
            var today = DateOnly.FromDateTime(now);
            if (!string.IsNullOrEmpty(body.Website)) return Results.Redirect($"/t/{key}");
            if (!Validator.TryValidateObject(body, new(body), null, true)) return Page(team, body, "Please write what we can do, your name, your address and your phone number.", time);
            if (body.Day is { } day && (day < today.AddDays(-1) || day > today.AddDays(90))) return Page(team, body, "Please choose a day in the next three months.", time);

            await using var transaction = await db.Database.BeginTransactionAsync(cancel);
            var version = await db.NextVersionAsync(team.Id, cancel);
            if (await db.Jobs.CountAsync(x => x.TeamId == team.Id && x.IsRequest, cancel) >= MostWaiting) return Page(team, body, "Many people have asked already. Please call us.", time);
            var number = await db.Jobs.Where(x => x.TeamId == team.Id).MaxAsync(x => (int?)x.Number, cancel) ?? 0;
            var job = new Job
            {
                TeamId = team.Id, Number = number + 1, IsRequest = true, Type = body.Type, Title = body.What!.Trim(), Customer = body.Name!.Trim(), Address = body.Address!.Trim(), Phone = body.Phone!.Trim(),
                Details = string.IsNullOrWhiteSpace(body.More) ? null : body.More.Trim(), PlannedFor = body.Day ?? today.AddDays(1), PageKey = Tokens.Random(16), Version = version,
            };
            job.Events.Add(new() { Id = Guid.CreateVersion7(), MemberName = job.Customer[..Math.Min(80, job.Customer.Length)], Kind = EventKind.Requested, At = now });
            db.Jobs.Add(job);
            await db.SaveChangesAsync(cancel);
            await transaction.CommitAsync(cancel);
            return Results.Redirect($"/r/{job.PageKey}");
        }).DisableAntiforgery().RequireRateLimiting("customer");
    }

    private static IResult Page(Team team, Form form, string? wrong, TimeProvider time)
    {
        static string Text(string? text) => System.Net.WebUtility.HtmlEncode(text ?? "");
        var today = DateOnly.FromDateTime(time.GetUtcNow().UtcDateTime);
        string Field(string name, string label, string? value, int most, string more = "") => $"<label for={name}>{label}</label><input id={name} name={name} value=\"{Text(value)}\" maxlength={most} required {more}>";
        var types = string.Join("", new[] { (JobType.Water, "Water"), (JobType.Heating, "Heating"), (JobType.Electric, "Electric"), (JobType.Other, "Something else") }.Select(x => $"<label class=pick><input type=radio name=type value={x.Item1}{(form.Type == x.Item1 ? " checked" : "")}><span>{x.Item2}</span></label>"));
        return Report.Html($"Ask for a visit, {team.Name}", $"""
            <p class=team>{Text(team.Name)}</p><h1>How can we help you?</h1><p>Tell us what is broken. We look at it and send somebody. You can follow the visit on the next page.</p>
            {(wrong is null ? "" : $"<p class=wrong role=alert>{wrong}</p>")}
            <form method=post class=ask><fieldset class=picks><legend>What is it about?</legend>{types}</fieldset>
            {Field("what", "What has to be done?", form.What, 120, "placeholder=\"The radiator stays cold\"")}{Field("name", "Your name", form.Name, 120, "autocomplete=name")}{Field("address", "Address", form.Address, 200, "autocomplete=street-address")}{Field("phone", "Phone", form.Phone, 30, "autocomplete=tel inputmode=tel")}
            <label for=day>Which day would be good?</label><input id=day name=day type=date min={today:yyyy-MM-dd} max={today.AddDays(90):yyyy-MM-dd} value="{form.Day:yyyy-MM-dd}">
            <label for=more>What else should we know? <small>(if you like)</small></label><textarea id=more name=more rows=3 maxlength=1000>{Text(form.More)}</textarea>
            <p class=trap aria-hidden=true><label>Website <input name=website tabindex=-1 autocomplete=off></label></p>
            <button>Send the request</button></form>
            {(team.IsDemo ? "<p class=small>This is an example company. Nobody will come, and what you write is deleted after a day.</p>" : "")}
            """, wrong is null ? 200 : 400);
    }
}
