using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;

namespace FieldFlow.Api;

/// <summary>A made-up company for people who only look. It is deleted after a day.</summary>
public static class DemoTeam
{
    public static (Guid Manager, Guid Worker) Add(AppDb db, DateTime now, string passwordHash)
    {
        var team = new Team { Name = "Example Heating & Water", Code = AccountEndpoints.NewCode(), IsDemo = true, CreatedAt = now, Version = 1 };
        Member Person(string name, Role role) => new() { TeamId = team.Id, Name = name, Email = $"{Guid.NewGuid():n}@demo.invalid", PasswordHash = passwordHash, Role = role };
        var mira = Person("Mira Hoti", Role.Manager);
        var driton = Person("Driton Berisha", Role.Worker);
        var sara = Person("Sara Gashi", Role.Worker);
        db.AddRange(team, mira, driton, sara);
        var today = DateOnly.FromDateTime(now);
        var number = 0;

        Job New(string title, string customer, string address, int day, string time, Member? who, string? details, params string[] list)
        {
            var job = new Job
            {
                TeamId = team.Id, Number = ++number, Title = title, Customer = customer, Address = address, Phone = "+383 40 000 000", Details = details, PlannedFor = today.AddDays(day), PlannedTime = TimeOnly.Parse(time), MemberId = who?.Id, Version = 1,
                Checklist = [.. list.Select((text, index) => new CheckItem($"p{index}", text, false))],
            };
            job.Events.Add(new() { Id = Guid.CreateVersion7(), MemberId = mira.Id, MemberName = mira.Name, Kind = EventKind.Created, At = now.AddDays(Math.Min(day, 0) - 1) });
            db.Jobs.Add(job);
            return job;
        }

        void Finish(Job job, Member who, int hour, int minutes, string summary, string signedBy)
        {
            var start = job.PlannedFor.ToDateTime(new(hour, 5), DateTimeKind.Utc);
            (job.Status, job.StartedAt, job.DoneAt, job.Summary, job.SignedBy) = (JobStatus.Done, start, start.AddMinutes(minutes), summary, signedBy);
            job.Signature = "M20 80 L38 40 L50 85 L62 50 L78 82 L96 60 L118 78 L140 55 L170 80 L215 62 L270 70";
            job.ReportKey = Tokens.Random(16);
            job.Checklist = [.. job.Checklist.Select(x => x with { Done = true })];
            job.Events.Add(new() { Id = Guid.CreateVersion7(), MemberId = who.Id, MemberName = who.Name, Kind = EventKind.Started, At = start });
            job.Events.Add(new() { Id = Guid.CreateVersion7(), MemberId = who.Id, MemberName = who.Name, Kind = EventKind.Finished, At = start.AddMinutes(minutes), Text = summary });
        }

        Finish(New("Yearly boiler service", "Teuta Maliqi", "Rr. Nëna Terezë 14, Prishtina", -2, "08:00", driton, null, "Clean the burner", "Measure the exhaust gas"), driton, 8, 70, "Burner cleaned and values measured. Everything is in order.", "Teuta Maliqi");
        Finish(New("Leak under the sink", "Valon Sadiku", "Rr. Agim Ramadani 3, Prishtina", -1, "10:00", sara, null, "Find the leak", "Replace the seal"), sara, 10, 45, "Seal replaced. Tested for ten minutes, no more water.", "V. Sadiku");
        New("Radiator stays cold", "Drita Berisha", "Rr. Garibaldi 21, Prishtina", 0, "08:30", driton, "Third floor. The bell doesn’t work, please call.", "Bleed the radiator", "Check the valve", "Check the pressure of the boiler");
        New("Install a water heater", "Café Dodona", "Rr. Fehmi Agani 8, Prishtina", 0, "11:00", driton, "80 litres, the new one stands in the cellar. There is no signal down there.", "Turn off the water", "Take down the old heater", "Mount the new heater", "Check for leaks");
        New("Blocked drain", "Fatos Hoxha", "Rr. Rexhep Luci 5, Prishtina", 0, "14:30", sara, null, "Clear the drain", "Rinse for five minutes");
        New("Thermostat replacement", "Nora Osmani", "Rr. Luan Haradinaj 40, Prishtina", 1, "09:00", driton, null, "Take down the old one", "Connect and test the new one");
        New("Offer for a new bathroom", "Arta Krasniqi", "Rr. Bill Clinton 17, Prishtina", 1, "13:00", null, "Measure the room and take photos.");
        New("Boiler service", "Example School", "Rr. e Shkollës 1, Fushë Kosova", 3, "07:30", sara, null, "Clean the burner", "Measure the exhaust gas", "Replace the filter");
        return (mira.Id, driton.Id);
    }
}
