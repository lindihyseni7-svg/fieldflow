using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using FieldFlow.Api.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace FieldFlow.Api.Accounts;

public sealed record Me(Guid Id, Guid TeamId, string Name, Role Role)
{
    public static ValueTask<Me?> BindAsync(HttpContext http) => ValueTask.FromResult(http.Items["me"] as Me);
    public Me MustBeManager() => Role == Role.Manager ? this : throw new Problem(403, "Only the office can do this.");
}

public static class Tokens
{
    public static readonly TimeSpan LivesUnused = TimeSpan.FromDays(60);
    public static string Random(int bytes) => Convert.ToBase64String(RandomNumberGenerator.GetBytes(bytes)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    public static string Hash(string token) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}

/// <summary>Reads "Authorization: Bearer ...". A phone sends no cookies, so other websites can't use the account of a visitor.</summary>
public sealed class TokenHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder, AppDb db, TimeProvider time) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var header = Request.Headers.Authorization.ToString();
        if (!header.StartsWith("Bearer ", StringComparison.Ordinal) || header.Length > 200) return AuthenticateResult.NoResult();
        var hash = Tokens.Hash(header[7..]);
        var session = await db.Sessions.Include(x => x.Member).SingleOrDefaultAsync(x => x.TokenHash == hash, Context.RequestAborted);
        var now = time.GetUtcNow().UtcDateTime;
        if (session is null || session.UsedAt < now - Tokens.LivesUnused) return AuthenticateResult.Fail("Unknown token");
        // Once an hour is enough to know that a phone is still in use.
        if (session.UsedAt < now.AddHours(-1)) { session.UsedAt = now; await db.SaveChangesAsync(Context.RequestAborted); }
        var member = session.Member!;
        Context.Items["me"] = new Me(member.Id, member.TeamId, member.Name, member.Role);
        Context.Items["session"] = session.TokenHash;
        return AuthenticateResult.Success(new(new(new ClaimsIdentity([new(ClaimTypes.NameIdentifier, member.Id.ToString())], Scheme.Name)), Scheme.Name));
    }
}
