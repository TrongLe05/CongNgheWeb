using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using CongNgheWeb.Application.Common.Interfaces;
using Microsoft.AspNetCore.Authorization;

namespace CongNgheWeb.API.Authorization;

public sealed class PermissionAuthorizationHandler : AuthorizationHandler<PermissionRequirement>
{
    private readonly IUserAccessCacheService _accessCache;

    public PermissionAuthorizationHandler(IUserAccessCacheService accessCache)
    {
        _accessCache = accessCache;
    }

    protected override async Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        PermissionRequirement requirement)
    {
        var sub = context.User.FindFirstValue(JwtRegisteredClaimNames.Sub)
            ?? context.User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!Guid.TryParse(sub, out var userId))
        {
            return;
        }

        UserAccessSnapshot? snapshot = null;
        if (context.Resource is HttpContext httpContext &&
            httpContext.Items.TryGetValue(UserAccessCacheService.HttpContextItemKey, out var item) &&
            item is UserAccessSnapshot cachedInRequest)
        {
            snapshot = cachedInRequest;
        }

        snapshot ??= await _accessCache.GetUserAccessAsync(userId);
        if (snapshot is null || snapshot.IsLocked || snapshot.IsDeleted)
        {
            return;
        }

        if (snapshot.Permissions.Contains(requirement.Permission))
        {
            context.Succeed(requirement);
        }
    }
}
