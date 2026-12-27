namespace CongNgheWeb.Application.Common.Interfaces;

public interface IAuditWriter
{
    Task WriteAsync(
        Guid? actorId,
        string action,
        string entityName,
        string? entityId,
        object? beforeData = null,
        object? afterData = null,
        string? ipAddress = null,
        CancellationToken cancellationToken = default);
}
