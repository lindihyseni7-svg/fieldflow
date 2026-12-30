using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace FieldFlow.Api.Data;

public sealed class AppDb(DbContextOptions<AppDb> options) : DbContext(options)
{
    public DbSet<Team> Teams => Set<Team>();
    public DbSet<Member> Members => Set<Member>();
    public DbSet<Session> Sessions => Set<Session>();
    public DbSet<Job> Jobs => Set<Job>();
    public DbSet<JobEvent> Events => Set<JobEvent>();
    public DbSet<Photo> Photos => Set<Photo>();
    public DbSet<HandledAction> HandledActions => Set<HandledAction>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Team>(team =>
        {
            team.Property(x => x.Name).HasMaxLength(80);
            team.Property(x => x.Code).HasMaxLength(12);
            team.HasIndex(x => x.Code).IsUnique();
        });
        model.Entity<Member>(member =>
        {
            member.Property(x => x.Name).HasMaxLength(80);
            member.Property(x => x.Email).HasMaxLength(254);
            member.Property(x => x.Role).HasConversion<string>().HasMaxLength(10);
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
            job.Property(x => x.ReportKey).HasMaxLength(32);
            job.Property(x => x.Checklist).HasColumnType("jsonb").HasConversion(
                list => JsonSerializer.Serialize(list, JsonSerializerOptions.Web),
                text => JsonSerializer.Deserialize<List<CheckItem>>(text, JsonSerializerOptions.Web)!,
                new ValueComparer<List<CheckItem>>((a, b) => a!.SequenceEqual(b!), list => list.Aggregate(0, HashCode.Combine), list => list.ToList()));
            job.HasIndex(x => new { x.TeamId, x.Version });
            job.HasIndex(x => new { x.TeamId, x.Number }).IsUnique();
            job.HasIndex(x => x.ReportKey).IsUnique();
            job.HasOne<Team>().WithMany().HasForeignKey(x => x.TeamId).OnDelete(DeleteBehavior.Cascade);
            job.HasOne(x => x.Member).WithMany().HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.SetNull);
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
    public async Task<long> NextVersionAsync(Guid teamId, CancellationToken cancel) =>
        (await Database.SqlQuery<long>($"update teams set version = version + 1 where id = {teamId} returning version as \"Value\"").ToListAsync(cancel)).Single();
}
