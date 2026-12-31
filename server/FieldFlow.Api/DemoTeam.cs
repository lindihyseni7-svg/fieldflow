using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;

namespace FieldFlow.Api;

/// <summary>A made-up company in the middle of a working day, for people who only look. It is deleted after a day.</summary>
public static class DemoTeam
{
    public static (Guid Manager, Guid Worker) Add(AppDb db, DateTime now, TimeSpan offset, string passwordHash)
    {
        var team = new Team { Name = "Example Heating & Water", Code = AccountEndpoints.NewCode(), RequestKey = Tokens.Random(12), IsDemo = true, CreatedAt = now, Version = 1 };
        Member Person(string name, Role role, List<JobType>? skills = null, List<string>? tools = null) => new() { TeamId = team.Id, Name = name, Skills = skills ?? [], Tools = tools ?? [], Email = $"{Guid.NewGuid():n}@demo.invalid", PasswordHash = passwordHash, Role = role };
        var mira = Person("Mira Hoti", Role.Manager);
        var driton = Person("Driton Berisha", Role.Worker, [JobType.Heating, JobType.Water], ["Gas meter", "Pipe press"]);
        var sara = Person("Sara Gashi", Role.Worker, [JobType.Water, JobType.Other], ["Pipe press", "Drain camera"]);
        var blerim = Person("Blerim Krasniqi", Role.Worker, [JobType.Heating, JobType.Water], ["Gas meter"]);
        var elira = Person("Elira Morina", Role.Worker, [JobType.Electric, JobType.Other], ["Cable finder"]);
        // Only Blerim is on the way at the moment.
        (blerim.Latitude, blerim.Longitude, blerim.SeenAt) = (42.6741, 21.1498, now);
        db.AddRange(team, mira, driton, sara, blerim, elira);
        // The working day of the visitor, who can be in another time zone.
        var today = DateOnly.FromDateTime(now + offset);
        Asset Device(JobType type, string name, string customer, string address, string serial, int monthsOld, int warranty, int? every)
        {
            var asset = new Asset { TeamId = team.Id, Type = type, Name = name, Customer = customer, Address = address, Serial = serial, InstalledOn = today.AddMonths(-monthsOld), WarrantyUntil = today.AddMonths(warranty - monthsOld), EveryMonths = every };
            db.Assets.Add(asset);
            return asset;
        }
        var boiler = Device(JobType.Heating, "Gas boiler, 24 kW", "Teuta Maliqi", "Rr. Nëna Terezë 14, Prishtina", "EX-240-1181", 26, 60, 12);
        var heater = Device(JobType.Water, "Water heater, 80 l", "Café Dodona", "Rr. Fehmi Agani 8, Prishtina", "EX-080-4410", 118, 24, null);
        var school = Device(JobType.Heating, "Heating of the main building", "Example School", "Rr. e Shkollës 1, Fushë Kosova", "EX-900-0072", 40, 36, 12);
        Device(JobType.Electric, "Main fuse box", "Example School", "Rr. e Shkollës 1, Fushë Kosova", "EX-FB-0009", 90, 24, 24);
        var number = 0;

        Job New(JobType type, string title, string customer, string address, double latitude, double longitude, int day, string time, Member? who, string? details = null, bool isUrgent = false, params string[] list)
        {
            var job = new Job
            {
                TeamId = team.Id, Number = ++number, Type = type, IsUrgent = isUrgent, Title = title, Customer = customer, Address = address, Latitude = latitude, Longitude = longitude, Phone = "+383 40 000 000", Details = details,
                PlannedFor = today.AddDays(day), PlannedTime = TimeOnly.Parse(time), MemberId = who?.Id, PageKey = Tokens.Random(16), Version = 1, Checklist = [.. list.Select((text, index) => new CheckItem($"p{index}", text, false))],
            };
            Happened(job, mira, EventKind.Created, now.AddDays(Math.Min(day, 0) - 1));
            db.Jobs.Add(job);
            return job;
        }

        static void Happened(Job job, Member who, EventKind kind, DateTime at, string? text = null) => job.Events.Add(new() { Id = Guid.CreateVersion7(), MemberId = who.Id, MemberName = who.Name, Kind = kind, At = at, Text = text });

        Job Start(Job job, Member who, DateTime at, int points = 0)
        {
            (job.Status, job.AcceptedAt, job.LeftAt, job.ArrivedAt, job.StartedAt) = (JobStatus.Started, at.AddMinutes(-90), at.AddMinutes(-18), at.AddMinutes(-3), at);
            Happened(job, who, EventKind.Left, at.AddMinutes(-18));
            Happened(job, who, EventKind.Arrived, at.AddMinutes(-3));
            Happened(job, who, EventKind.Started, at);
            job.Checklist = [.. job.Checklist.Select((x, index) => x with { Done = index < points })];
            return job;
        }

        Job Finish(Job job, Member who, int minutes, string summary, string signedBy, int? stars = null, string? opinion = null, DateTime? end = null, int late = 0)
        {
            var done = end ?? job.PlannedFor.ToDateTime(job.PlannedTime!.Value, DateTimeKind.Utc).AddMinutes(minutes + late) - offset;
            Start(job, who, done.AddMinutes(-minutes), 99);
            (job.Status, job.DoneAt, job.Summary, job.SignedBy, job.Stars, job.Opinion) = (JobStatus.Done, done, summary, signedBy, stars, opinion);
            job.Signature = "M30 88 L34 60 L42 34 L56 28 L66 44 L58 66 L40 78 L62 80 L82 62 L92 78 L108 60 L118 78 L138 58 L148 76 L176 64 L204 74 L246 62";
            Happened(job, who, EventKind.Finished, done, summary);
            if (stars is not null) job.Events.Add(new() { Id = Guid.CreateVersion7(), MemberName = job.Customer, Kind = EventKind.Rated, At = done.AddMinutes(35), Text = $"{stars}" });
            return job;
        }

        void Photo(Job job, Member who, string name, DateTime at)
        {
            var photo = new Photo { Id = Guid.CreateVersion7(), TeamId = team.Id, MemberId = who.Id, JobId = job.Id, Key = Tokens.Random(16), ContentType = "image/jpeg", Content = Picture(name), ReceivedAt = at };
            db.Photos.Add(photo);
            Happened(job, who, EventKind.Photo, at, photo.Id.ToString());
        }

        // The days before, so the office has something to look back at.
        var service = Finish(New(JobType.Heating, "Yearly boiler service", "Teuta Maliqi", "Rr. Nëna Terezë 14, Prishtina", 42.6608, 21.1609, -3, "08:00", driton, null, false, "Clean the burner", "Measure the exhaust gas"), driton, 70, "Burner cleaned and values measured. Everything is in order.", "Teuta Maliqi", 5, "On time and very friendly.");
        service.AssetId = boiler.Id;
        Photo(service, driton, "boiler", service.StartedAt!.Value.AddMinutes(20));
        Finish(New(JobType.Electric, "New sockets in the office", "Studio Rrita", "Rr. UÇK 50, Prishtina", 42.6587, 21.1571, -3, "10:30", elira), elira, 130, "Six sockets mounted and measured.", "R. Dushi", 4);
        var leak = Finish(New(JobType.Water, "Leak under the sink", "Valon Sadiku", "Rr. Agim Ramadani 3, Prishtina", 42.6650, 21.1640, -2, "10:00", sara, null, false, "Find the leak", "Replace the seal"), sara, 45, "Seal replaced. Tested for ten minutes, no more water.", "V. Sadiku", 5);
        leak.Materials = [new("m1", "Seal, 40 mm", 2, 1.80m), new("m2", "Drain pipe", 1, 7.50m)];
        Photo(leak, sara, "sink", leak.StartedAt!.Value.AddMinutes(12));
        Finish(New(JobType.Heating, "Heating makes noises", "Drita Berisha", "Rr. Garibaldi 21, Prishtina", 42.6596, 21.1583, -2, "13:00", driton), driton, 55, "Pump replaced and air let out of the system.", "D. Berisha", 4, null, null, 40);
        Finish(New(JobType.Water, "Replace the kitchen tap", "Arta Krasniqi", "Bulevardi Bill Clinton 17, Prishtina", 42.6532, 21.1502, -1, "09:00", blerim), blerim, 50, "New tap mounted.", "Arta K.", 5, "Everything clean afterwards.", null, 25);
        Finish(New(JobType.Heating, "Two new thermostats", "Café Dodona", "Rr. Fehmi Agani 8, Prishtina", 42.6622, 21.1588, -1, "11:00", driton), driton, 80, "Both thermostats work and are explained to the staff.", "Dodona");
        Finish(New(JobType.Electric, "Fuse goes out again and again", "Fatos Hoxha", "Rr. Rexhep Luci 5, Prishtina", 42.6601, 21.1625, -1, "14:00", elira), elira, 95, "Broken cable behind the oven found and replaced.", "F. Hoxha", 5);

        // Today.
        var morning = Finish(New(JobType.Water, "Dripping shower", "Nora Osmani", "Rr. Luan Haradinaj 40, Prishtina", 42.6570, 21.1560, 0, "07:30", driton, null, false, "Replace the cartridge", "Test hot and cold"), driton, 35, "Cartridge replaced, the shower is dry.", "Nora Osmani", 5, "Quick and clean.", now.AddMinutes(-150));
        morning.Materials = [new("m1", "Shower cartridge", 1, 24.90m)];
        New(JobType.Heating, "Radiator stays cold", "Drita Berisha", "Rr. Garibaldi 21, Prishtina", 42.6596, 21.1583, 0, "09:30", driton, "Third floor. The bell doesn’t work, please call.", false, "Bleed the radiator", "Check the valve", "Check the pressure of the boiler");
        var install = New(JobType.Water, "Install a water heater", "Café Dodona", "Rr. Fehmi Agani 8, Prishtina", 42.6622, 21.1588, 0, "11:00", driton, "80 litres, the new one stands in the cellar. There is no signal down there.", true, "Turn off the water", "Take down the old heater", "Mount the new heater", "Check for leaks");
        (install.Minutes, install.Needs, install.AssetId) = (120, ["Pipe press"], heater.Id);
        Happened(install, mira, EventKind.Assigned, now.AddMinutes(-50), driton.Name);
        New(JobType.Heating, "Thermostat replacement", "Example Dental Clinic", "Rr. Bekim Fehmiu 12, Prishtina", 42.6489, 21.1610, 0, "15:00", driton, null, false, "Take down the old one", "Connect and test the new one");
        var drain = Start(New(JobType.Water, "Blocked drain", "Fatos Hoxha", "Rr. Rexhep Luci 5, Prishtina", 42.6601, 21.1625, 0, "10:00", sara, null, false, "Clear the drain", "Rinse for five minutes", "Clean the floor"), sara, now.AddMinutes(-42), 2);
        drain.Materials = [new("m1", "Drain cleaner", 1, 12.00m)];
        Photo(drain, sara, "kitchen", now.AddMinutes(-31));
        Happened(drain, sara, EventKind.Note, now.AddMinutes(-15), "The pipe behind the wall is old. I would offer a new one.");
        var way = New(JobType.Heating, "Boiler shows an error", "Teuta Maliqi", "Rr. Nëna Terezë 14, Prishtina", 42.6608, 21.1609, 0, "10:30", blerim, "The display says E9.", true, "Read the error", "Check the gas pressure");
        (way.AcceptedAt, way.LeftAt, way.AssetId, way.Needs) = (now.AddMinutes(-20), now.AddMinutes(-6), boiler.Id, ["Gas meter"]);
        Happened(way, blerim, EventKind.Left, now.AddMinutes(-6));
        Finish(New(JobType.Electric, "Lamp in the stairs", "House Dardania 4", "Rr. Dardania 4, Prishtina", 42.6521, 21.1553, 0, "08:00", elira), elira, 25, "Lamp and motion sensor replaced.", "Caretaker", null, null, now.AddMinutes(-100));
        New(JobType.Electric, "Connect the new oven", "Arta Krasniqi", "Bulevardi Bill Clinton 17, Prishtina", 42.6532, 21.1502, 0, "13:00", elira, null, false, "Turn off the power", "Connect", "Measure");

        // The days after.
        New(JobType.Heating, "Yearly boiler service", "Studio Rrita", "Rr. UÇK 50, Prishtina", 42.6587, 21.1571, 1, "08:30", driton, null, false, "Clean the burner", "Measure the exhaust gas");
        New(JobType.Water, "Offer for a new bathroom", "Arta Krasniqi", "Bulevardi Bill Clinton 17, Prishtina", 42.6532, 21.1502, 1, "13:00", null, "Measure the room and take photos.").Needs = ["Drain camera"];
        New(JobType.Water, "Pressure is too low", "Valon Sadiku", "Rr. Agim Ramadani 3, Prishtina", 42.6650, 21.1640, 1, "10:00", sara);
        New(JobType.Electric, "Check the main fuse box", "Example School", "Rr. e Shkollës 1, Fushë Kosova", 42.6390, 21.0962, 2, "07:30", elira);
        var yearly = New(JobType.Heating, "Boiler service", "Example School", "Rr. e Shkollës 1, Fushë Kosova", 42.6390, 21.0962, 2, "07:30", blerim, null, false, "Clean the burner", "Measure the exhaust gas", "Replace the filter");
        (yearly.AssetId, yearly.Minutes, yearly.Needs) = (school.Id, 180, ["Gas meter"]);
        New(JobType.Other, "Seal the bathroom window", "Nora Osmani", "Rr. Luan Haradinaj 40, Prishtina", 42.6570, 21.1560, 3, "09:00", null);
        var parts = New(JobType.Heating, "Pump makes noises", "House Dardania 4", "Rr. Dardania 4, Prishtina", 42.6521, 21.1553, 1, "15:00", blerim);
        parts.WaitsFor = WaitsFor.Parts;
        Happened(parts, blerim, EventKind.Waiting, now.AddHours(-20), nameof(WaitsFor.Parts));
        var request = New(JobType.Water, "The toilet runs all the time", "Liridon Ahmeti", "Rr. Agim Ramadani 88, Prishtina", 42.6672, 21.1668, 1, "00:00", null, "It started yesterday evening. Anybody is at home after 14:00.");
        (request.IsRequest, request.PlannedTime) = (true, null);
        request.Events.Clear();
        request.Events.Add(new() { Id = Guid.CreateVersion7(), MemberName = request.Customer, Kind = EventKind.Requested, At = now.AddMinutes(-12) });
        install.Events.Add(new() { Id = Guid.CreateVersion7(), MemberName = install.Customer, Kind = EventKind.Message, At = now.AddMinutes(-25), Text = "Please come through the back door, the front is closed until noon." });
        return (mira.Id, driton.Id);
    }

    private static byte[] Picture(string name)
    {
        using var stream = typeof(DemoTeam).Assembly.GetManifestResourceStream($"demo/{name}.jpg")!;
        var content = new byte[stream.Length];
        stream.ReadExactly(content);
        return content;
    }
}
