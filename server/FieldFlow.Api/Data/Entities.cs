namespace FieldFlow.Api.Data;

public sealed class Team
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public required string Name { get; set; }
    /// <summary>What a new worker types to join.</summary>
    public required string Code { get; set; }
    /// <summary>The secret part of the page where customers ask for a visit.</summary>
    public required string RequestKey { get; init; }
    /// <summary>Goes up with every change of a job. Phones remember the last number that they have seen.</summary>
    public long Version { get; set; }
    public bool IsDemo { get; init; }
    public DateTime CreatedAt { get; init; }
}

public enum Role { Manager, Worker }

public sealed class Member
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public Guid TeamId { get; init; }
    public Team? Team { get; init; }
    public required string Name { get; set; }
    public required string Email { get; set; }
    public required string PasswordHash { get; set; }
    public Role Role { get; init; }
    /// <summary>The kinds of work that this person has learned.</summary>
    public List<JobType> Skills { get; set; } = [];
    /// <summary>What lies in their car, for example a gas meter.</summary>
    public List<string> Tools { get; set; } = [];
    /// <summary>The last day of a holiday or an illness.</summary>
    public DateOnly? AwayUntil { get; set; }
    /// <summary>Only the last place, only on the way to a customer, and only if the worker switched it on.</summary>
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public DateTime? SeenAt { get; set; }
}

/// <summary>A phone that is signed in. Only the hash of its token is here, so a copy of the database opens nothing.</summary>
public sealed class Session
{
    public required string TokenHash { get; init; }
    public Guid MemberId { get; init; }
    public Member? Member { get; init; }
    public DateTime UsedAt { get; set; }
}

public enum JobStatus { Open, Started, Done, Cancelled }

public enum JobType { Water, Heating, Electric, Other }

public sealed record CheckItem(string Id, string Text, bool Done);

/// <summary>Why the work can't go on.</summary>
public enum WaitsFor { Parts, Customer }

/// <summary>Something that was built in. The customer sees it in the report.</summary>
public sealed record Material(string Id, string Name, decimal Amount, decimal Price);

public sealed class Job
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public Guid TeamId { get; init; }
    public int Number { get; init; }
    public Guid? MemberId { get; set; }
    public Member? Member { get; set; }
    public JobStatus Status { get; set; }
    public JobType Type { get; set; }
    public bool IsUrgent { get; set; }
    /// <summary>A customer asked for this visit, and the office has not planned it yet.</summary>
    public bool IsRequest { get; set; }
    /// <summary>How long the work will take, as the office thinks.</summary>
    public int Minutes { get; set; } = 60;
    /// <summary>What the worker has to bring.</summary>
    public List<string> Needs { get; set; } = [];
    public Guid? AssetId { get; set; }
    public required string Title { get; set; }
    public required string Customer { get; set; }
    public required string Address { get; set; }
    /// <summary>Where the address is on the map, if somebody looked for it.</summary>
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public string? Phone { get; set; }
    public string? Details { get; set; }
    public DateOnly PlannedFor { get; set; }
    public TimeOnly? PlannedTime { get; set; }
    public List<CheckItem> Checklist { get; set; } = [];
    public List<Material> Materials { get; set; } = [];
    public DateTime? AcceptedAt { get; set; }
    /// <summary>When the worker left for the customer.</summary>
    public DateTime? LeftAt { get; set; }
    public DateTime? ArrivedAt { get; set; }
    public DateTime? StartedAt { get; set; }
    public WaitsFor? WaitsFor { get; set; }
    public DateTime? DoneAt { get; set; }
    public string? Summary { get; set; }
    public string? SignedBy { get; set; }
    /// <summary>The lines of the finger as an SVG path.</summary>
    public string? Signature { get; set; }
    /// <summary>The secret part of the page for the customer. It shows when somebody comes, and later the report.</summary>
    public required string PageKey { get; init; }
    /// <summary>One to five stars from the customer.</summary>
    public int? Stars { get; set; }
    public string? Opinion { get; set; }
    public long Version { get; set; }
    public List<JobEvent> Events { get; init; } = [];
    public List<Photo> Photos { get; init; } = [];
}

public enum EventKind { Created, Changed, Left, Started, Note, Photo, Finished, Cancelled, Reopened, Rated, Assigned, Accepted, Arrived, Waiting, GoesOn, Requested, Message, Answer }

/// <summary>Something that happened. Its id comes from the phone, so the same action never counts twice.</summary>
public sealed class JobEvent
{
    public Guid Id { get; init; }
    public Guid JobId { get; init; }
    public Guid? MemberId { get; init; }
    public required string MemberName { get; init; }
    public EventKind Kind { get; init; }
    /// <summary>When it happened on the phone. It can arrive much later.</summary>
    public DateTime At { get; init; }
    public string? Text { get; init; }
    public double? Latitude { get; init; }
    public double? Longitude { get; init; }
}

/// <summary>A device of a customer that the team looks after, for example a boiler. Its page opens with a QR code on the device.</summary>
public sealed class Asset
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public Guid TeamId { get; init; }
    public JobType Type { get; set; }
    public required string Name { get; set; }
    public required string Customer { get; set; }
    public required string Address { get; set; }
    public string? Serial { get; set; }
    public DateOnly? InstalledOn { get; set; }
    public DateOnly? WarrantyUntil { get; set; }
    /// <summary>How many months may lie between two services.</summary>
    public int? EveryMonths { get; set; }
    public string? Notes { get; set; }
}

public sealed class Photo
{
    public Guid Id { get; init; }
    public Guid TeamId { get; init; }
    public Guid? MemberId { get; init; }
    /// <summary>Empty until the action arrives that says where the photo belongs.</summary>
    public Guid? JobId { get; set; }
    /// <summary>A part of its address, because an image on a page can't send a token.</summary>
    public required string Key { get; init; }
    public required string ContentType { get; init; }
    public required byte[] Content { get; init; }
    public DateTime ReceivedAt { get; init; }
}

/// <summary>Every action that was decided, also a refused one. A phone that lost the answer asks again and gets the same.</summary>
public sealed class HandledAction
{
    public Guid Id { get; init; }
    public Guid MemberId { get; init; }
    public string? Refusal { get; init; }
    public DateTime At { get; init; }
}
