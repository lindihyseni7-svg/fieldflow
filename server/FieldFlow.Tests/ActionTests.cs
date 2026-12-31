using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;
using FieldFlow.Api.Jobs;

namespace FieldFlow.Tests;

public sealed class ActionTests
{
    private static readonly DateTime Now = new(2027, 3, 15, 12, 0, 0, DateTimeKind.Utc);
    private static readonly Me Driton = new(Guid.NewGuid(), Guid.NewGuid(), "Driton", Role.Worker);
    private static Job New() => new() { TeamId = Driton.TeamId, MemberId = Driton.Id, Title = "a", Customer = "b", Address = "c", PageKey = "k", Checklist = [new("p1", "Valve", false)] };
    private static string? Do(Job job, ActionKind kind, DateTime? at = null, string? text = null, string? item = null, bool done = true, string? signature = null, Me? me = null, Photo? photo = null) =>
        Actions.Apply(job, new(Guid.NewGuid(), job.Id, kind, at ?? Now, text, item, done, photo?.Id, 42.66, 21.16, "Drita", signature), me ?? Driton, Now, photo);

    [Fact]
    public void A_job_goes_from_start_to_finish()
    {
        var job = New();
        Assert.Null(Do(job, ActionKind.Start, Now.AddHours(-2)));
        Assert.Null(Do(job, ActionKind.Start, Now.AddHours(-1)));
        Assert.Null(Do(job, ActionKind.Check, item: "p1"));
        Assert.Null(Do(job, ActionKind.Note, text: "Valve was stuck"));
        Assert.Null(Do(job, ActionKind.Finish, text: "Repaired", signature: "M1 2 L3 4.5"));
        Assert.Equal((JobStatus.Done, Now.AddHours(-2), Now), (job.Status, job.StartedAt, job.DoneAt));
        Assert.True(job.Checklist[0].Done);
        Assert.Equal([EventKind.Started, EventKind.Note, EventKind.Finished], job.Events.Select(x => x.Kind));
        Assert.Equal("This job is finished already.", Do(job, ActionKind.Start));
        Assert.Null(Do(job, ActionKind.Note, text: "Forgot to say"));
    }

    [Fact]
    public void Finishing_without_a_start_counts_from_the_end()
    {
        var job = New();
        Assert.Null(Do(job, ActionKind.Finish, text: "Repaired"));
        Assert.Equal(job.DoneAt, job.StartedAt);
    }

    [Fact]
    public void Somebody_can_be_on_the_way_only_before_the_work()
    {
        var job = New();
        Assert.Null(Do(job, ActionKind.Leave, Now.AddHours(-1)));
        Assert.Null(Do(job, ActionKind.Leave));
        Assert.Equal((Now.AddHours(-1), JobStatus.Open), (job.LeftAt, job.Status));
        Assert.Single(job.Events);
        Do(job, ActionKind.Finish, text: "Repaired");
        Assert.NotNull(Do(job, ActionKind.Leave));
    }

    [Fact]
    public void A_job_is_accepted_and_can_wait_for_parts()
    {
        var job = New();
        Assert.Null(Do(job, ActionKind.Accept, Now.AddHours(-3)));
        Assert.Null(Do(job, ActionKind.Leave, Now.AddHours(-2)));
        Assert.Null(Do(job, ActionKind.Arrive, Now.AddHours(-1)));
        Assert.Null(Do(job, ActionKind.Arrive));
        Assert.Equal((Now.AddHours(-3), Now.AddHours(-2), Now.AddHours(-1)), (job.AcceptedAt, job.LeftAt, job.ArrivedAt));
        Assert.Null(Do(job, ActionKind.Start));
        Assert.Null(Do(job, ActionKind.Wait, text: "Parts"));
        Assert.Null(Do(job, ActionKind.Wait, text: "Parts"));
        Assert.Equal(WaitsFor.Parts, job.WaitsFor);
        Assert.Null(Do(job, ActionKind.Wait));
        Assert.Null(job.WaitsFor);
        Do(job, ActionKind.Wait, text: "Customer");
        Do(job, ActionKind.Finish, text: "Repaired");
        Assert.Null(job.WaitsFor);
        Assert.Equal([EventKind.Accepted, EventKind.Left, EventKind.Arrived, EventKind.Started, EventKind.Waiting, EventKind.GoesOn, EventKind.Waiting, EventKind.Finished], job.Events.Select(x => x.Kind));
    }

    [Fact]
    public void Driving_there_means_that_it_is_accepted()
    {
        var job = New();
        Do(job, ActionKind.Leave);
        Assert.Equal(Now, job.AcceptedAt);
        Assert.Equal(10, LiveEndpoints.MinutesBetween(42.6629, 21.1655, 42.6629, 21.2114));
    }

    [Fact]
    public void Material_is_added_changed_and_removed()
    {
        var job = New();
        string? Use(string? name, decimal amount, decimal price = 2.5m) => Actions.Apply(job, new(Guid.NewGuid(), job.Id, ActionKind.Material, Now, name, "m1", Amount: amount, Price: price), Driton, Now);
        Assert.Null(Use("Seal", 2));
        Assert.Null(Use("Seal", 3));
        Assert.Equal(new Material("m1", "Seal", 3, 2.5m), Assert.Single(job.Materials));
        Assert.NotNull(Use(" ", 1));
        Assert.NotNull(Use("Seal", 1, -1));
        Assert.NotNull(Use("Seal", 100_000));
        Assert.Null(Use(null, 0));
        Assert.Empty(job.Materials);
    }

    [Fact]
    public void A_wrong_clock_is_corrected()
    {
        var job = New();
        Do(job, ActionKind.Start, Now.AddDays(2));
        Assert.Equal(Now, job.StartedAt);
        job = New();
        Do(job, ActionKind.Start, Now.AddYears(-5));
        Assert.Equal(Now.AddDays(-30), job.StartedAt);
    }

    [Fact]
    public void Actions_that_make_no_sense_are_refused()
    {
        Assert.Contains("somebody else", Do(New(), ActionKind.Start, me: Driton with { Id = Guid.NewGuid() }));
        Assert.Null(Do(New(), ActionKind.Start, me: Driton with { Id = Guid.NewGuid(), Role = Role.Manager }));
        var cancelled = New();
        cancelled.Status = JobStatus.Cancelled;
        Assert.Contains("cancelled", Do(cancelled, ActionKind.Note, text: "hello"));
        Assert.NotNull(Do(New(), ActionKind.Note, text: "  "));
        Assert.NotNull(Do(New(), ActionKind.Finish));
        Assert.NotNull(Do(New(), ActionKind.Check, item: "p9"));
        Assert.NotNull(Do(New(), ActionKind.Photo));
        Assert.NotNull(Do(New(), ActionKind.Finish, text: "ok", signature: "\"/><script>"));
        Assert.NotNull(Do(New(), ActionKind.Note, text: new string('x', 2001)));
    }

    [Fact]
    public void Nobody_attaches_the_photo_of_somebody_else()
    {
        Photo Of(Guid member) => new() { Id = Guid.NewGuid(), MemberId = member, Key = "k", ContentType = "image/png", Content = [] };
        Assert.NotNull(Do(New(), ActionKind.Photo, photo: Of(Guid.NewGuid())));
        var job = New();
        var photo = Of(Driton.Id);
        Assert.Null(Do(job, ActionKind.Photo, photo: photo));
        Assert.Equal(job.Id, photo.JobId);
    }

    [Theory]
    [InlineData(0, "Less than a minute")]
    [InlineData(45, "45 min")]
    [InlineData(60, "1 h")]
    [InlineData(1505, "25 h 5 min")]
    public void Durations_are_easy_to_read(int minutes, string expected) => Assert.Equal(expected, Report.Duration(TimeSpan.FromMinutes(minutes)));
}
