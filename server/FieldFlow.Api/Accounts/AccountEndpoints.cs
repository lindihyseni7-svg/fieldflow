using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using FieldFlow.Api.Data;
using FieldFlow.Api.Jobs;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace FieldFlow.Api.Accounts;

public static class AccountEndpoints
{
    public sealed record NewTeam([Required, StringLength(80)] string Team, [Required, StringLength(80)] string Name, [Required, EmailAddress, StringLength(254)] string Email, [Required, StringLength(100, MinimumLength = 8, ErrorMessage = "The password needs at least 8 letters.")] string Password);
    public sealed record Join([Required, StringLength(12)] string Code, [Required, StringLength(80)] string Name, [Required, EmailAddress, StringLength(254)] string Email, [Required, StringLength(100, MinimumLength = 8, ErrorMessage = "The password needs at least 8 letters.")] string Password);
    public sealed record SignIn([Required, StringLength(254)] string Email, [Required, StringLength(100)] string Password);
    public sealed record DemoRole(Role Role, [Range(-840, 840)] int Offset = 0);
    public sealed record MemberInput(List<JobType>? Skills, List<string>? Tools, DateOnly? AwayUntil);
    public sealed record MeAnswer(Guid Id, string Name, string Email, Role Role, string Team, string? Code, string? RequestPage, bool IsDemo);
    public sealed record SignedIn(string Token, MeAnswer Me);

    private const int MostMembers = 30, MostDemos = 60;
    private static readonly PasswordHasher<Member> Passwords = new();
    private static readonly string NobodysHash = Passwords.HashPassword(null!, Tokens.Random(20));

    public static void MapAccounts(this IEndpointRouteBuilder app)
    {
        var open = app.MapGroup("/api/account").RequireRateLimiting("sign-in");
        open.MapPost("/team", CreateTeamAsync);
        open.MapPost("/join", JoinAsync);
        open.MapPost("/login", LoginAsync);
        open.MapPost("/demo", DemoAsync);

        var own = app.MapGroup("/api/account").RequireAuthorization();
        own.MapGet("/me", async (Me me, AppDb db, CancellationToken cancel) => await DescribeAsync(db, me.Id, cancel));
        own.MapPost("/demo/switch", SwitchAsync);
        own.MapPost("/logout", async (HttpContext http, AppDb db, CancellationToken cancel) =>
        {
            var hash = (string)http.Items["session"]!;
            await db.Sessions.Where(x => x.TokenHash == hash).ExecuteDeleteAsync(cancel);
            return Results.NoContent();
        });
        own.MapDelete("/", DeleteAsync);

        var team = app.MapGroup("/api/team").RequireAuthorization();
        team.MapPost("/code", async (Me me, AppDb db, CancellationToken cancel) =>
        {
            var found = await db.Teams.SingleAsync(x => x.Id == me.MustBeManager().TeamId, cancel);
            found.Code = NewCode();
            await db.SaveChangesAsync(cancel);
            return new { found.Code };
        });
        team.MapPut("/members/{id:guid}", async (Guid id, MemberInput body, Me me, AppDb db, CancellationToken cancel) =>
        {
            var tools = (body.Tools ?? []).Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            if (tools.Count > 20 || tools.Any(x => x.Length > 60)) throw Problem.BadInput("A person can have 20 tools with 60 letters each.");
            await using var transaction = await db.Database.BeginTransactionAsync(cancel);
            await db.NextVersionAsync(me.MustBeManager().TeamId, cancel);
            var member = await db.Members.SingleOrDefaultAsync(x => x.Id == id && x.TeamId == me.TeamId, cancel) ?? throw Problem.NotFound();
            (member.Skills, member.Tools, member.AwayUntil) = ([.. (body.Skills ?? []).Distinct()], tools, body.AwayUntil);
            await db.SaveChangesAsync(cancel);
            await transaction.CommitAsync(cancel);
            return Results.NoContent();
        });
        team.MapDelete("/members/{id:guid}", async (Guid id, Me me, AppDb db, TimeProvider time, CancellationToken cancel) =>
        {
            var member = await db.Members.SingleOrDefaultAsync(x => x.Id == id && x.TeamId == me.MustBeManager().TeamId && x.Role == Role.Worker, cancel) ?? throw Problem.NotFound();
            await RemoveAsync(db, member, cancel);
            return Results.NoContent();
        });
    }

    /// <summary>Easy to read out on the phone: without letters that look or sound like others.</summary>
    public static string NewCode() => RandomNumberGenerator.GetString("ACDEFHJKLMNPRTUWXY347", 8);

    private static async Task<SignedIn> CreateTeamAsync(NewTeam body, AppDb db, TimeProvider time, CancellationToken cancel)
    {
        Problem.Check(body);
        var team = new Team { Name = body.Team.Trim(), Code = NewCode(), RequestKey = Tokens.Random(12), CreatedAt = time.GetUtcNow().UtcDateTime };
        db.Teams.Add(team);
        return await AddMemberAsync(db, team, body.Name, body.Email, body.Password, Role.Manager, time, cancel);
    }

    private static async Task<SignedIn> JoinAsync(Join body, AppDb db, TimeProvider time, CancellationToken cancel)
    {
        Problem.Check(body);
        var code = body.Code.Trim().ToUpperInvariant();
        var team = await db.Teams.SingleOrDefaultAsync(x => x.Code == code && !x.IsDemo, cancel) ?? throw Problem.BadInput("No team has this code. Ask your office for the right one.");
        if (await db.Members.CountAsync(x => x.TeamId == team.Id, cancel) >= MostMembers) throw Problem.Conflict($"This team has {MostMembers} people already, which is the limit.");
        return await AddMemberAsync(db, team, body.Name, body.Email, body.Password, Role.Worker, time, cancel);
    }

    private static async Task<SignedIn> AddMemberAsync(AppDb db, Team team, string name, string email, string password, Role role, TimeProvider time, CancellationToken cancel)
    {
        var member = new Member { TeamId = team.Id, Name = name.Trim(), Email = email.Trim().ToLowerInvariant(), PasswordHash = "", Role = role };
        member.PasswordHash = Passwords.HashPassword(member, password);
        db.Members.Add(member);
        var token = AddSession(db, member.Id, time);
        try { await db.SaveChangesAsync(cancel); }
        catch (DbUpdateException problem) when (problem.InnerException is Npgsql.PostgresException { SqlState: "23505", ConstraintName: "ix_members_email" }) { throw Problem.Conflict("This email has an account already. Sign in instead."); }
        return new(token, await DescribeAsync(db, member.Id, cancel));
    }

    private static string AddSession(AppDb db, Guid memberId, TimeProvider time)
    {
        var token = Tokens.Random(32);
        db.Sessions.Add(new() { TokenHash = Tokens.Hash(token), MemberId = memberId, UsedAt = time.GetUtcNow().UtcDateTime });
        return token;
    }

    private static async Task<SignedIn> LoginAsync(SignIn body, AppDb db, TimeProvider time, CancellationToken cancel)
    {
        Problem.Check(body);
        var email = body.Email.Trim().ToLowerInvariant();
        var member = await db.Members.SingleOrDefaultAsync(x => x.Email == email && !x.Team!.IsDemo, cancel);
        // Always compares a password, so the time doesn't say if there is an account.
        var fits = Passwords.VerifyHashedPassword(member!, member?.PasswordHash ?? NobodysHash, body.Password) != PasswordVerificationResult.Failed;
        if (member is null || !fits) throw new Problem(401, "The email or the password is wrong.");
        var token = AddSession(db, member.Id, time);
        await db.SaveChangesAsync(cancel);
        return new(token, await DescribeAsync(db, member.Id, cancel));
    }

    private static async Task<SignedIn> DemoAsync(DemoRole body, AppDb db, TimeProvider time, CancellationToken cancel)
    {
        if (await db.Teams.CountAsync(x => x.IsDemo, cancel) >= MostDemos) throw new Problem(503, "Too many people try the demo now. Come back later, or create a team.");
        Problem.Check(body);
        var (manager, worker) = DemoTeam.Add(db, time.GetUtcNow().UtcDateTime, TimeSpan.FromMinutes(body.Offset), NobodysHash);
        var id = body.Role == Role.Manager ? manager : worker;
        var token = AddSession(db, id, time);
        await db.SaveChangesAsync(cancel);
        return new(token, await DescribeAsync(db, id, cancel));
    }

    /// <summary>In the demo, one person can look at both sides.</summary>
    private static async Task<SignedIn> SwitchAsync(Me me, HttpContext http, AppDb db, TimeProvider time, CancellationToken cancel)
    {
        if (!await db.Teams.AnyAsync(x => x.Id == me.TeamId && x.IsDemo, cancel)) throw Problem.NotFound();
        var other = me.Role == Role.Manager ? Role.Worker : Role.Manager;
        var id = await db.Members.Where(x => x.TeamId == me.TeamId && x.Role == other).OrderBy(x => x.Id).Select(x => x.Id).FirstAsync(cancel);
        var old = (string)http.Items["session"]!;
        await db.Sessions.Where(x => x.TokenHash == old).ExecuteDeleteAsync(cancel);
        db.ChangeTracker.Clear();
        var token = AddSession(db, id, time);
        await db.SaveChangesAsync(cancel);
        return new(token, await DescribeAsync(db, id, cancel));
    }

    private static Task<MeAnswer> DescribeAsync(AppDb db, Guid id, CancellationToken cancel) =>
        db.Members.Where(x => x.Id == id).Select(x => new MeAnswer(x.Id, x.Name, x.Email, x.Role, x.Team!.Name, x.Role == Role.Manager ? x.Team.Code : null, x.Role == Role.Manager ? "/t/" + x.Team.RequestKey : null, x.Team.IsDemo)).SingleAsync(cancel);

    private static async Task<IResult> DeleteAsync(Me me, AppDb db, CancellationToken cancel)
    {
        // The team belongs to its office. Without it, nobody could work with the jobs any more.
        if (me.Role == Role.Manager) await db.Teams.Where(x => x.Id == me.TeamId).ExecuteDeleteAsync(cancel);
        else await RemoveAsync(db, await db.Members.SingleAsync(x => x.Id == me.Id, cancel), cancel);
        return Results.NoContent();
    }

    private static async Task RemoveAsync(AppDb db, Member member, CancellationToken cancel)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancel);
        var version = await db.NextVersionAsync(member.TeamId, cancel);
        await db.Jobs.Where(x => x.MemberId == member.Id).ExecuteUpdateAsync(set => set.SetProperty(x => x.MemberId, (Guid?)null).SetProperty(x => x.Version, version), cancel);
        await db.Events.Where(x => x.MemberId == member.Id).ExecuteUpdateAsync(set => set.SetProperty(x => x.MemberName, "Former worker"), cancel);
        await db.Members.Where(x => x.Id == member.Id).ExecuteDeleteAsync(cancel);
        await transaction.CommitAsync(cancel);
    }
}
