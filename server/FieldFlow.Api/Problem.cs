using System.ComponentModel.DataAnnotations;

namespace FieldFlow.Api;

/// <summary>A mistake that people can understand. The message is shown to them.</summary>
public sealed class Problem(int status, string message) : Exception(message)
{
    public int Status => status;
    public static Problem BadInput(string message) => new(400, message);
    public static Problem NotFound() => new(404, "This does not exist any more.");
    public static Problem Conflict(string message) => new(409, message);

    /// <summary>Checks the attributes of a request and reports the first mistake.</summary>
    public static T Check<T>(T body) where T : class
    {
        var mistakes = new List<ValidationResult>();
        if (!Validator.TryValidateObject(body, new(body), mistakes, true)) throw BadInput(mistakes[0].ErrorMessage ?? "Please check what you wrote.");
        return body;
    }
}
