namespace CongNgheWeb.Application.Common.Interfaces;

public interface IRealtimePublisher
{
    Task PublishToUserAsync(Guid userId, string eventName, object payload, CancellationToken cancellationToken = default);
    Task PublishToActivityAsync(Guid activityId, string eventName, object payload, CancellationToken cancellationToken = default);
    Task PublishToFacultyAsync(Guid facultyId, string eventName, object payload, CancellationToken cancellationToken = default);
    Task PublishToAllAsync(string eventName, object payload, CancellationToken cancellationToken = default) => Task.CompletedTask;
}
