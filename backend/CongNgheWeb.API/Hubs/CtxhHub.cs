using System.Security.Claims;
using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace CongNgheWeb.API.Hubs;

[Authorize]
public sealed class CtxhHub : Hub
{
    private static readonly HashSet<string> NonPublicStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "DRAFT", "PENDING", "REJECTED"
    };

    private readonly IUserAccessCacheService _accessCache;
    private readonly IActivityRepository _activityRepository;

    public CtxhHub(IUserAccessCacheService accessCache, IActivityRepository activityRepository)
    {
        _accessCache = accessCache;
        _activityRepository = activityRepository;
    }

    public override async Task OnConnectedAsync()
    {
        var userId = GetCurrentUserId();
        if (userId.HasValue)
        {
            var snapshot = await _accessCache.GetUserAccessAsync(userId.Value, Context.ConnectionAborted);
            if (snapshot is null || snapshot.IsLocked || snapshot.IsDeleted)
            {
                Context.Abort();
                return;
            }

            await Groups.AddToGroupAsync(Context.ConnectionId, GetUserGroup(userId.Value));

            foreach (var facultyId in snapshot.FacultyScopes)
            {
                await Groups.AddToGroupAsync(Context.ConnectionId, GetFacultyGroup(facultyId));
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

        var userId = GetCurrentUserId();
        if (!userId.HasValue)
        {
            throw new HubException("Unauthorized.");
        }

        var snapshot = await _accessCache.GetUserAccessAsync(userId.Value, Context.ConnectionAborted);
        if (snapshot is null || snapshot.IsLocked || snapshot.IsDeleted)
        {
            throw new HubException("Forbidden.");
        }

        var activity = await _activityRepository.GetByIdWithDetailsAsync(activityId, Context.ConnectionAborted);
        if (activity is null)
        {
            throw new HubException("Activity not found.");
        }

        var canManage = snapshot.IsSchoolWideAdmin ||
                        activity.CreatedBy == userId.Value ||
                        (activity.FacultyId.HasValue && snapshot.FacultyScopes.Contains(activity.FacultyId.Value));

        if (!canManage && (activity.IsArchived || NonPublicStatuses.Contains(activity.Status)))
        {
            throw new HubException("Forbidden.");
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
