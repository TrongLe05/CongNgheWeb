using CongNgheWeb.Application.Common.Interfaces;

namespace CongNgheWeb.Infrastructure.Services;

public sealed class NoOpRealtimePublisher : IRealtimePublisher
{
    public Task PublishToUserAsync(Guid userId, string eventName, object payload, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task PublishToActivityAsync(Guid activityId, string eventName, object payload, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task PublishToFacultyAsync(Guid facultyId, string eventName, object payload, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task PublishToAllAsync(string eventName, object payload, CancellationToken cancellationToken = default)
        => Task.CompletedTask;
}

public sealed class NoOpAuditWriter : IAuditWriter
{
    public Task WriteAsync(
        Guid? actorId,
        string action,
        string entityName,
        string? entityId,
        object? beforeData = null,
        object? afterData = null,
        string? ipAddress = null,
        CancellationToken cancellationToken = default)
        => Task.CompletedTask;
}

public sealed class NoOpMandatoryAssignmentService : IMandatoryAssignmentService
{
    public Task AssignForActivityAsync(Guid activityId, CancellationToken cancellationToken = default)
        => Task.CompletedTask;

    public Task AssignForNewStudentsAsync(IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default)
        => Task.CompletedTask;
}

public sealed class NoOpPermissionCacheInvalidator : IPermissionCacheInvalidator
{
    public void InvalidateUser(Guid userId) { }
    public void InvalidateUsers(IEnumerable<Guid> userIds) { }
    public void InvalidateAll() { }
}
