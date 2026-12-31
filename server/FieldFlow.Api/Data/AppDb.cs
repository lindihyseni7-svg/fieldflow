using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FieldFlow.Api.Data;

public sealed class AppDb(DbContextOptions<AppDb> options) : DbContext(options)
{
    public DbSet<Team> Teams => Set<Team>();
    public DbSet<Member> Members => Set<Member>();
    public DbSet<Session> Sessions => Set<Session>();
    public DbSet<Job> Jobs => Set<Job>();
    public DbSet<JobEvent> Events => Set<JobEvent>();
    public DbSet<Asset> Assets => Set<Asset>();
    public DbSet<Photo> Photos => Set<Photo>();
    public DbSet<HandledAction> HandledActions => Set<HandledAction>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Team>(team =>
        {
            team.Property(x => x.Name).HasMaxLength(80);
            team.Property(x => x.Code).HasMaxLength(12);
            team.Property(x => x.RequestKey).HasMaxLength(32);
            team.HasIndex(x => x.Code).IsUnique();
            team.HasIndex(x => x.RequestKey).IsUnique();
        });
        model.Entity<Member>(member =>
        {
            member.Property(x => x.Name).HasMaxLength(80);
            member.Property(x => x.Email).HasMaxLength(254);
            member.Property(x => x.Role).HasConversion<string>().HasMaxLength(10);
            member.Property(x => x.Skills).IsList();
            member.Property(x => x.Tools).IsList();
            member.HasIndex(x => x.Email).IsUnique();
            member.HasOne(x => x.Team).WithMany().HasForeignKey(x => x.TeamId).OnDelete(DeleteBehavior.Cascade);
        });
        model.Entity<Session>(session =>
        {
            session.HasKey(x => x.TokenHash);
            session.Property(x => x.TokenHash).HasMaxLength(64);
            session.HasOne(x => x.Member).WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.Cascade);
        });
        model.Entity<Job>(job =>
        {
            job.Property(x => x.Status).HasConversion<string>().HasMaxLength(10);
            job.Property(x => x.Title).HasMaxLength(120);
            job.Property(x => x.Customer).HasMaxLength(120);
            job.Property(x => x.Address).HasMaxLength(200);
            job.Property(x => x.Phone).HasMaxLength(30);
            job.Property(x => x.Details).HasMaxLength(2000);
            job.Property(x => x.Summary).HasMaxLength(2000);
            job.Property(x => x.SignedBy).HasMaxLength(80);
            job.Property(x => x.PageKey).HasMaxLength(32);
            job.Property(x => x.Opinion).HasMaxLength(500);
            job.Property(x => x.Type).HasConversion<string>().HasMaxLength(10);
            job.Property(x => x.Materials).IsList();
            job.Property(x => x.Checklist).IsList();
            job.Property(x => x.Needs).IsList();
            job.Property(x => x.WaitsFor).HasConversion<string>().HasMaxLength(10);
            job.HasIndex(x => new { x.TeamId, x.Version });
            job.HasIndex(x => new { x.TeamId, x.Number }).IsUnique();
            job.HasIndex(x => x.PageKey).IsUnique();
            job.HasOne<Team>().WithMany().HasForeignKey(x => x.TeamId).OnDelete(DeleteBehavior.Cascade);
            job.HasOne(x => x.Member).WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.SetNull);
        });
        model.Entity<Asset>(asset =>
        {
            asset.Property(x => x.Type).HasConversion<string>().HasMaxLength(10);
            asset.Property(x => x.Name).HasMaxLength(120);
            asset.Property(x => x.Customer).HasMaxLength(120);
            asset.Property(x => x.Address).HasMaxLength(200);
            asset.Property(x => x.Serial).HasMaxLength(80);
            asset.Property(x => x.Notes).HasMaxLength(1000);
            asset.HasOne<Team>().WithMany().HasForeignKey(x => x.TeamId).OnDelete(DeleteBehavior.Cascade);
            asset.HasMany<Job>().WithOne().HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.SetNull);
        });
        model.Entity<JobEvent>(happened =>
        {
            happened.Property(x => x.Id).ValueGeneratedNever();
            happened.Property(x => x.Kind).HasConversion<string>().HasMaxLength(10);
            happened.Property(x => x.MemberName).HasMaxLength(80);
            happened.Property(x => x.Text).HasMaxLength(2000);
            happened.HasOne<Job>().WithMany(x => x.Events).HasForeignKey(x => x.JobId).OnDelete(DeleteBehavior.Cascade);
            happened.HasOne<Member>().WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.SetNull);
        });
        model.Entity<Photo>(photo =>
        {
            photo.Property(x => x.Id).ValueGeneratedNever();
            photo.Property(x => x.Key).HasMaxLength(32);
            photo.Property(x => x.ContentType).HasMaxLength(20);
            photo.HasOne<Team>().WithMany().HasForeignKey(x => x.TeamId).OnDelete(DeleteBehavior.Cascade);
            photo.HasOne<Job>().WithMany(x => x.Photos).HasForeignKey(x => x.JobId).OnDelete(DeleteBehavior.Cascade);
            photo.HasOne<Member>().WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.SetNull);
        });
        model.Entity<HandledAction>(action =>
        {
            action.Property(x => x.Id).ValueGeneratedNever();
            action.Property(x => x.Refusal).HasMaxLength(200);
            action.HasOne<Member>().WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.Cascade);
        });
    }

    /// <summary>
    /// The next version of a team. The update locks the row of the team until the end of the transaction,
    /// so versions become visible in their order and no phone can miss a change.
    /// </summary>
    public async Task<long> NextVersionAsync(Guid teamId, CancellationToken cancel)
    {
        ChangedTeam = teamId;
        return (await Database.SqlQuery<long>($"update teams set version = version + 1 where id = {teamId} returning version as \"Value\"").ToListAsync(cancel)).Single();
    }

    /// <summary>After the request, all open phones of this team hear that there is something new.</summary>
    public Guid? ChangedTeam { get; set; }
}

internal static class ListColumns
{
    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    /// <summary>A short list that is always read as a whole, so it needs no table.</summary>
    public static void IsList<T>(this PropertyBuilder<List<T>> property) => property.HasColumnType("jsonb").HasConversion(
        list => JsonSerializer.Serialize(list, Options),
        text => JsonSerializer.Deserialize<List<T>>(text, Options)!,
        new ValueComparer<List<T>>((a, b) => a!.SequenceEqual(b!), list => list.Aggregate(0, (sum, one) => HashCode.Combine(sum, one)), list => list.ToList()));
}
