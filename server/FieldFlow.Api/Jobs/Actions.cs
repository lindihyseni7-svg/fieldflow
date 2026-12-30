using System.Text.RegularExpressions;
using FieldFlow.Api.Accounts;
using FieldFlow.Api.Data;

namespace FieldFlow.Api.Jobs;

public enum ActionKind { Start, Note, Check, Photo, Finish }

/// <summary>Something that a person did, perhaps hours ago in a cellar without a signal.</summary>
public sealed record FieldAction(Guid Id, Guid JobId, ActionKind Kind, DateTime At, string? Text = null, string? ItemId = null, bool Done = false, Guid? PhotoId = null, double? Latitude = null, double? Longitude = null, string? SignedBy = null, string? Signature = null);

/// <summary>Decides what an action does to a job. It knows neither the database nor the web, so every rule can be tested alone.</summary>
public static partial class Actions
{
    public const int MostPhotos = 20, MostEvents = 300;

    /// <summary>Returns why the action is not possible, or null when it was done.</summary>
    public static string? Apply(Job job, FieldAction action, Me me, DateTime now, Photo? photo = null)
    {
        if (me.Role == Role.Worker && job.MemberId != me.Id) return "The office gave this job to somebody else.";
        if (job.Status == JobStatus.Cancelled) return "The office has cancelled this job.";
        if (job.Events.Count >= MostEvents) return "This job has too many entries.";
        var text = action.Text?.Trim();
        if (text?.Length > 2000) return "The text is too long.";
        // The clock of a phone can be wrong. It can't be tomorrow.
        var at = action.At.ToUniversalTime();
        if (at > now) at = now;
        if (at < now.AddDays(-30)) at = now.AddDays(-30);

        switch (action.Kind)
        {
            case ActionKind.Start:
                if (job.Status == JobStatus.Done) return "This job is finished already.";
                if (job.Status == JobStatus.Started) return null;
                job.Status = JobStatus.Started;
                job.StartedAt = at;
                Add(EventKind.Started);
                return null;
            case ActionKind.Note:
                if (string.IsNullOrEmpty(text)) return "The note is empty.";
                Add(EventKind.Note);
                return null;
            case ActionKind.Check:
                if (job.Status == JobStatus.Done) return "This job is finished already.";
                if (job.Checklist.All(item => item.Id != action.ItemId)) return "The office has removed this point.";
                job.Checklist = [.. job.Checklist.Select(item => item.Id == action.ItemId ? item with { Done = action.Done } : item)];
                return null;
            case ActionKind.Photo:
                if (photo is null || photo.MemberId != me.Id || photo.JobId is not null) return "The photo did not arrive.";
                if (job.Photos.Count >= MostPhotos) return $"A job can have {MostPhotos} photos.";
                photo.JobId = job.Id;
                Add(EventKind.Photo, photo.Id.ToString());
                return null;
            case ActionKind.Finish:
                if (job.Status == JobStatus.Done) return "This job is finished already.";
                if (string.IsNullOrEmpty(text)) return "Write what was done.";
                if (action.Signature is { } lines && (lines.Length > 20_000 || !Path().IsMatch(lines))) return "The signature could not be read.";
                if (action.SignedBy?.Trim().Length > 80) return "The name is too long.";
                // Somebody forgot to press "Start". The work is done anyway.
                job.StartedAt ??= at;
                job.Status = JobStatus.Done;
                job.DoneAt = at < job.StartedAt ? job.StartedAt : at;
                job.Summary = text;
                job.SignedBy = string.IsNullOrWhiteSpace(action.SignedBy) ? null : action.SignedBy.Trim();
                job.Signature = string.IsNullOrEmpty(action.Signature) ? null : action.Signature;
                job.ReportKey ??= Tokens.Random(16);
                Add(EventKind.Finished);
                return null;
            default: return "This version of the app is too new or too old.";
        }

        void Add(EventKind kind, string? other = null) => job.Events.Add(new()
        {
            Id = action.Id, JobId = job.Id, MemberId = me.Id, MemberName = me.Name, Kind = kind, At = at, Text = other ?? text,
            Latitude = action.Latitude is >= -90 and <= 90 && action.Longitude is >= -180 and <= 180 ? action.Latitude : null,
            Longitude = action.Latitude is >= -90 and <= 90 && action.Longitude is >= -180 and <= 180 ? action.Longitude : null,
        });
    }

    /// <summary>Only lines, so nothing else can get into the picture of the report.</summary>
    [GeneratedRegex(@"\A[ML0-9 .-]*\z")]
    private static partial Regex Path();
}
