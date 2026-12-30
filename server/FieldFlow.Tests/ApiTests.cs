using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FieldFlow.Api;
using FieldFlow.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Tests;

public sealed class ApiTests : IAsyncLifetime
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3];
    private readonly TestApp app = new();
    public Task InitializeAsync() => Task.CompletedTask;
    public async Task DisposeAsync() => await app.DisposeAsync();

    private object Action(Guid job, string kind, Guid? id = null, string? text = null, Guid? photoId = null) => new { id = id ?? Guid.NewGuid(), jobId = job, kind, at = app.Clock.Now, text, photoId };
    private static JsonElement[] Jobs(JsonElement answer) => [.. answer.GetProperty("jobs").EnumerateArray()];

    [Fact]
    public async Task A_phone_gets_only_what_changed()
    {
        var office = await app.OfficeAsync();
        var worker = await app.WorkerAsync(office);
        var first = await office.AddJobAsync(worker.Id, "Valve");
        await office.AddJobAsync(null);
        var answer = await worker.SyncAsync();
        Assert.Equal(first, Assert.Single(Jobs(answer)).GetProperty("id").GetGuid());
        Assert.Equal(2, Jobs(await office.SyncAsync()).Length);

        var version = answer.GetProperty("version").GetInt64();
        Assert.Empty(Jobs(await worker.SyncAsync(version)));
        var second = await office.AddJobAsync(worker.Id);
        Assert.Equal(second, Assert.Single(Jobs(await worker.SyncAsync(version))).GetProperty("id").GetGuid());
        // A number from another database is worth nothing.
        Assert.Equal(2, Jobs(await worker.SyncAsync(9999)).Length);
    }

    [Fact]
    public async Task The_same_action_never_counts_twice()
    {
        var office = await app.OfficeAsync();
        var worker = await app.WorkerAsync(office);
        var job = await office.AddJobAsync(worker.Id);
        var note = Action(job, "Note", text: "Valve was stuck");
        await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => worker.SyncAsync(0, note, note)));
        var events = Jobs(await worker.SyncAsync()).Single().GetProperty("events").EnumerateArray();
        Assert.Single(events, x => x.GetProperty("kind").GetString() == "Note");
    }

    [Fact]
    public async Task Work_without_a_signal_meets_what_the_office_did_meanwhile()
    {
        var office = await app.OfficeAsync();
        var worker = await app.WorkerAsync(office);
        var cancelled = await office.AddJobAsync(worker.Id);
        var given = await office.AddJobAsync(worker.Id);
        var kept = await office.AddJobAsync(worker.Id);
        var version = (await worker.SyncAsync()).GetProperty("version").GetInt64();

        (await office.Client.PostAsync($"/api/jobs/{cancelled}/cancel", null)).EnsureSuccessStatusCode();
        (await office.Client.PutAsJsonAsync($"/api/jobs/{given}", Person.Input(null))).EnsureSuccessStatusCode();
        var refused = Guid.NewGuid();
        var answer = await worker.SyncAsync(version, Action(cancelled, "Start", refused), Action(given, "Start"), Action(kept, "Start"), Action(kept, "Finish", text: "Repaired"));
        Assert.Equal(["The office has cancelled this job.", "The office gave this job to somebody else."], answer.GetProperty("refused").EnumerateArray().Select(x => x.GetProperty("reason").GetString()!));
        Assert.Equal(given, answer.GetProperty("gone").EnumerateArray().Single().GetGuid());
        Assert.Equal("Done", Jobs(answer).Single(x => x.GetProperty("id").GetGuid() == kept).GetProperty("status").GetString());

        // The answer was lost, so the phone asks again. It has to hear the same, also when the job is open again.
        (await office.Client.PostAsync($"/api/jobs/{cancelled}/reopen", null)).EnsureSuccessStatusCode();
        Assert.Single((await worker.SyncAsync(version, Action(cancelled, "Start", refused))).GetProperty("refused").EnumerateArray());
    }

    [Fact]
    public async Task A_photo_arrives_once_and_only_with_its_secret()
    {
        var office = await app.OfficeAsync();
        var worker = await app.WorkerAsync(office);
        var job = await office.AddJobAsync(worker.Id);
        var photo = Guid.NewGuid();
        for (var time = 0; time < 2; time++) Assert.Equal(HttpStatusCode.NoContent, (await worker.Client.PutAsync($"/api/photos/{photo}", new ByteArrayContent(Png))).StatusCode);
        var shown = Jobs(await worker.SyncAsync(0, Action(job, "Photo", photoId: photo))).Single().GetProperty("photos").EnumerateArray().Single().GetProperty("url").GetString()!;
        var visitor = app.CreateClient();
        var loaded = await visitor.GetAsync(shown);
        Assert.Equal(Png, await loaded.Content.ReadAsByteArrayAsync());
        Assert.Equal("image/png", loaded.Content.Headers.ContentType!.MediaType);
        Assert.Equal(HttpStatusCode.NotFound, (await visitor.GetAsync(shown[..^3] + "abc")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await worker.Client.PutAsync($"/api/photos/{Guid.NewGuid()}", new StringContent("<svg onload=alert(1)>"))).StatusCode);
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, (await worker.Client.PutAsync($"/api/photos/{Guid.NewGuid()}", new ByteArrayContent(new byte[1_600_000]))).StatusCode);
    }

    [Fact]
    public async Task The_customer_gets_a_report()
    {
        var office = await app.OfficeAsync();
        var worker = await app.WorkerAsync(office);
        var job = await office.AddJobAsync(worker.Id, "Valve <b>");
        await worker.SyncAsync(0, Action(job, "Start"));
        app.Clock.Pass(TimeSpan.FromMinutes(75));
        var address = Jobs(await worker.SyncAsync(0, Action(job, "Finish", text: "Repaired & <script>"))).Single().GetProperty("report").GetString()!;
        var visitor = app.CreateClient();
        var page = await visitor.GetStringAsync(address);
        Assert.Contains("1 h 15 min", page);
        Assert.Contains("Repaired &amp; &lt;script&gt;", page);
        Assert.Contains("Valve &lt;b&gt;", page);
        (await office.Client.PostAsync($"/api/jobs/{job}/reopen", null)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NotFound, (await visitor.GetAsync(address)).StatusCode);
    }

    [Fact]
    public async Task Teams_are_strangers_to_each_other()
    {
        var office = await app.OfficeAsync();
        var worker = await app.WorkerAsync(office);
        var other = await app.OfficeAsync();
        var job = await office.AddJobAsync(worker.Id);
        Assert.Empty(Jobs(await other.SyncAsync()));
        Assert.Equal("This job does not exist any more.", (await other.SyncAsync(0, Action(job, "Note", text: "hello"))).GetProperty("refused")[0].GetProperty("reason").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await other.Client.PutAsJsonAsync($"/api/jobs/{job}", Person.Input(null))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.Client.PostAsync($"/api/jobs/{job}/cancel", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.Client.DeleteAsync($"/api/team/members/{worker.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await other.Client.PostAsJsonAsync("/api/jobs", Person.Input(worker.Id))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await worker.Client.PostAsJsonAsync("/api/jobs", Person.Input(null))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.CreateClient().PostAsJsonAsync("/api/sync", new { since = 0 })).StatusCode);
    }

    [Fact]
    public async Task Changing_a_job_keeps_its_ticks()
    {
        var office = await app.OfficeAsync();
        var job = await office.AddJobAsync(null, "Valve", "Pressure");
        var list = Jobs(await office.SyncAsync()).Single().GetProperty("checklist");
        var id = list[1].GetProperty("id").GetString()!;
        await office.SyncAsync(0, new { id = Guid.NewGuid(), jobId = job, kind = "Check", at = app.Clock.Now, itemId = id, done = true });
        (await office.Client.PutAsJsonAsync($"/api/jobs/{job}", new { title = "a", customer = "b", address = "c", plannedFor = "2027-03-16", checklist = new[] { new { id = (string?)id, text = "Pressure of the boiler" }, new { id = (string?)null, text = "New" } } })).EnsureSuccessStatusCode();
        list = Jobs(await office.SyncAsync()).Single().GetProperty("checklist");
        Assert.Equal([("Pressure of the boiler", true), ("New", false)], list.EnumerateArray().Select(x => (x.GetProperty("text").GetString()!, x.GetProperty("done").GetBoolean())));
    }

    [Fact]
    public async Task Somebody_who_leaves_loses_the_way_in_and_the_jobs()
    {
        var office = await app.OfficeAsync();
        var worker = await app.WorkerAsync(office);
        await office.AddJobAsync(worker.Id);
        (await office.Client.DeleteAsync($"/api/team/members/{worker.Id}")).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized, (await worker.Client.GetAsync("/api/account/me")).StatusCode);
        Assert.Equal(JsonValueKind.Null, Jobs(await office.SyncAsync()).Single().GetProperty("memberId").ValueKind);
        (await office.Client.DeleteAsync("/api/account")).EnsureSuccessStatusCode();
        Assert.Equal(0, await app.WithDbAsync(db => db.Jobs.CountAsync()));
    }

    [Fact]
    public async Task Signing_in_and_out()
    {
        var office = await app.OfficeAsync();
        var email = office.Me.GetProperty("email").GetString()!;
        var client = app.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync("/api/account/login", new { email, password = "wrong" })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync("/api/account/team", new { team = "a", name = "b", email = email.ToUpperInvariant(), password = "a-long-password" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync("/api/account/join", new { code = "NOTHING1", name = "b", email = "b@example.com", password = "a-long-password" })).StatusCode);
        var again = await app.SignInAsync("/api/account/login", new { email, password = "a-long-password" });
        (await again.Client.PostAsync("/api/account/logout", null)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized, (await again.Client.GetAsync("/api/account/me")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await office.Client.GetAsync("/api/account/me")).StatusCode);
        app.Clock.Pass(TimeSpan.FromDays(61));
        Assert.Equal(HttpStatusCode.Unauthorized, (await office.Client.GetAsync("/api/account/me")).StatusCode);
    }

    [Fact]
    public async Task The_demo_shows_both_sides_and_goes_away()
    {
        var driton = await app.SignInAsync("/api/account/demo", new { role = "Worker" });
        Assert.Equal(4, Jobs(await driton.SyncAsync()).Length);
        var switched = await (await driton.Client.PostAsync("/api/account/demo/switch", null)).Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Manager", switched.GetProperty("me").GetProperty("role").GetString());
        var office = app.CreateClient();
        office.DefaultRequestHeaders.Authorization = new("Bearer", switched.GetProperty("token").GetString());
        Assert.Equal(8, Jobs(await new Person(office, default).SyncAsync()).Length);
        app.Clock.Pass(TimeSpan.FromHours(25));
        await app.WithDbAsync(async db => { await Cleanup.RunAsync(db, app.Clock.Now); return 0; });
        Assert.Equal(HttpStatusCode.Unauthorized, (await office.GetAsync("/api/account/me")).StatusCode);
        var real = await app.OfficeAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await real.Client.PostAsync("/api/account/demo/switch", null)).StatusCode);
    }
}
