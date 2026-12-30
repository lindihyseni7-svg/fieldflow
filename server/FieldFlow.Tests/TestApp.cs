using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using FieldFlow.Api.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace FieldFlow.Tests;

/// <summary>A clock that only moves when a test says so.</summary>
public sealed class TestClock : TimeProvider
{
    private DateTimeOffset now = new(2027, 3, 15, 12, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => now;
    public DateTime Now => now.UtcDateTime;
    public void Pass(TimeSpan time) => now += time;
}

/// <summary>The whole server with its own database, which is deleted afterwards.</summary>
public sealed class TestApp : WebApplicationFactory<Program>
{
    private static readonly string Database = Environment.GetEnvironmentVariable("TEST_DATABASE") ?? "Host=localhost;Username=fieldflow;Password=fieldflow";
    private readonly string name = $"fieldflow_test_{Guid.NewGuid():n}";
    public TestClock Clock { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder web)
    {
        web.UseSetting("ConnectionStrings:Database", $"{Database};Database={name};Pooling=false");
        web.UseSetting("App:SignInsPerMinute", "1000");
        web.UseSetting("Logging:LogLevel:Default", "Warning");
        web.ConfigureTestServices(services => services.AddSingleton<TimeProvider>(Clock));
    }

    public async Task<Person> OfficeAsync() => await SignInAsync("/api/account/team", new { team = "Hoti", name = "Mira", email = $"{Guid.NewGuid():n}@example.com", password = "a-long-password" });
    public async Task<Person> WorkerAsync(Person office) => await SignInAsync("/api/account/join", new { code = office.Me.GetProperty("code").GetString()!.ToLowerInvariant(), name = "Driton", email = $"{Guid.NewGuid():n}@example.com", password = "a-long-password" });

    public async Task<Person> SignInAsync(string path, object body)
    {
        var client = CreateClient();
        var answer = await client.PostAsJsonAsync(path, body);
        Assert.True(answer.IsSuccessStatusCode, await answer.Content.ReadAsStringAsync());
        var json = await answer.Content.ReadFromJsonAsync<JsonElement>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", json.GetProperty("token").GetString());
        return new(client, json.GetProperty("me"));
    }

    public async Task<T> WithDbAsync<T>(Func<AppDb, Task<T>> work)
    {
        await using var scope = Services.CreateAsyncScope();
        return await work(scope.ServiceProvider.GetRequiredService<AppDb>());
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        await using var connection = new NpgsqlConnection($"{Database};Database=postgres;Pooling=false");
        await connection.OpenAsync();
        await using var drop = new NpgsqlCommand($"drop database if exists {name} with (force)", connection);
        await drop.ExecuteNonQueryAsync();
    }
}

public sealed record Person(HttpClient Client, JsonElement Me)
{
    public Guid Id => Me.GetProperty("id").GetGuid();

    public async Task<Guid> AddJobAsync(Guid? member, params string[] list)
    {
        var answer = await Client.PostAsJsonAsync("/api/jobs", Input(member, list));
        Assert.True(answer.IsSuccessStatusCode, await answer.Content.ReadAsStringAsync());
        return (await answer.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    public static object Input(Guid? member, params string[] list) => new { title = "Cold radiator", customer = "Drita", address = "Rr. Garibaldi 21", plannedFor = "2027-03-15", plannedTime = "08:30:00", memberId = member, checklist = list.Select(text => new { text }) };

    public async Task<JsonElement> SyncAsync(long since = 0, params object[] actions)
    {
        var answer = await Client.PostAsJsonAsync("/api/sync", new { since, actions });
        Assert.True(answer.IsSuccessStatusCode, await answer.Content.ReadAsStringAsync());
        return await answer.Content.ReadFromJsonAsync<JsonElement>();
    }
}
