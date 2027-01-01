using CongNgheWeb.API.Hubs;
using CongNgheWeb.Application.Common.Interfaces;
using Microsoft.AspNetCore.SignalR;

namespace CongNgheWeb.API.RealTime;

public sealed class SignalRRealtimePublisher : IRealtimePublisher
{
    private readonly IHubContext<CtxhHub> _hubContext;

    public SignalRRealtimePublisher(IHubContext<CtxhHub> hubContext)
    {
        _hubContext = hubContext;
    }

    public Task PublishToUserAsync(Guid userId, string eventName, object payload, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients
            .Group(CtxhHub.GetUserGroup(userId))
            .SendAsync(eventName, payload, cancellationToken);
    }

    public Task PublishToActivityAsync(Guid activityId, string eventName, object payload, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients
            .Group(CtxhHub.GetActivityGroup(activityId))
            .SendAsync(eventName, payload, cancellationToken);
    }

    public Task PublishToFacultyAsync(Guid facultyId, string eventName, object payload, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients
            .Group(CtxhHub.GetFacultyGroup(facultyId))
            .SendAsync(eventName, payload, cancellationToken);
    }

    public Task PublishToAllAsync(string eventName, object payload, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients.All.SendAsync(eventName, payload, cancellationToken);
    }
}
