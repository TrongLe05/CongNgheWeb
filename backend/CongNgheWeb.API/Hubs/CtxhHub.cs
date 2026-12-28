using System.Security.Claims;
using CongNgheWeb.Application.Common.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace CongNgheWeb.API.Hubs;

[Authorize]
public sealed class CtxhHub : Hub
{
    private readonly IUserAccessProvider _userAccessProvider;

    public CtxhHub(IUserAccessProvider userAccessProvider)
    {
        _userAccessProvider = userAccessProvider;
    }

    public override async Task OnConnectedAsync()
    {
        var userId = GetCurrentUserId();
        if (userId.HasValue)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, GetUserGroup(userId.Value));

            var snapshot = await _userAccessProvider.GetSnapshotAsync(userId.Value, Context.ConnectionAborted);
            if (snapshot is not null)
            {
                foreach (var facultyId in snapshot.FacultyScopes)
                {
                    await Groups.AddToGroupAsync(Context.ConnectionId, GetFacultyGroup(facultyId));
                }
            }
        }

        await base.OnConnectedAsync();
    }

    public async Task JoinActivityGroup(Guid activityId)
    {
        if (activityId == Guid.Empty)
        {
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, GetActivityGroup(activityId));
    }

    public async Task LeaveActivityGroup(Guid activityId)
    {
        if (activityId == Guid.Empty)
        {
            return;
        }

        await Groups.RemoveFromGroupAsync(Context.ConnectionId, GetActivityGroup(activityId));
    }

    public static string GetUserGroup(Guid userId) => $"user:{userId}";
    public static string GetActivityGroup(Guid activityId) => $"activity:{activityId}";
    public static string GetFacultyGroup(Guid facultyId) => $"faculty:{facultyId}";

    private Guid? GetCurrentUserId()
    {
        var raw = Context.User?.FindFirst("sub")?.Value
                  ?? Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        return Guid.TryParse(raw, out var id) ? id : null;
    }
}
