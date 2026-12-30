namespace FieldFlow.Api.Data;

public sealed class Team
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public required string Name { get; set; }
    /// <summary>What a new worker types to join.</summary>
    public required string Code { get; set; }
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

public sealed record CheckItem(string Id, string Text, bool Done);

public sealed class Job
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public Guid TeamId { get; init; }
    public int Number { get; init; }
    public Guid? MemberId { get; set; }
    public Member? Member { get; set; }
    public JobStatus Status { get; set; }
    public required string Title { get; set; }
    public required string Customer { get; set; }
    public required string Address { get; set; }
    public string? Phone { get; set; }
    public string? Details { get; set; }
    public DateOnly PlannedFor { get; set; }
    public TimeOnly? PlannedTime { get; set; }
    public List<CheckItem> Checklist { get; set; } = [];
    public DateTime? StartedAt { get; set; }
    public DateTime? DoneAt { get; set; }
    public string? Summary { get; set; }
    public string? SignedBy { get; set; }
    /// <summary>The lines of the finger as an SVG path.</summary>
    public string? Signature { get; set; }
    /// <summary>The secret part of the address of the report for the customer.</summary>
    public string? ReportKey { get; set; }
    public long Version { get; set; }
    public List<JobEvent> Events { get; init; } = [];
    public List<Photo> Photos { get; init; } = [];
}

public enum EventKind { Created, Changed, Started, Note, Photo, Finished, Cancelled, Reopened }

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
