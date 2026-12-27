using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Caching.Memory;
using Moq;

namespace CongNgheWeb.UnitTest.Auth;

public class PermissionAuthorizationTests
{
    [Fact]
    public async Task PermissionHandler_MultiRoleUnion_GrantsAccessForCombinedPermissions()
    {
        var userId = Guid.NewGuid();
        var provider = new Mock<IUserAccessProvider>();
        provider.Setup(p => p.GetSnapshotAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserAccessSnapshot(
                userId,
                IsLocked: false,
                IsDeleted: false,
                MustChangePassword: false,
                Roles: new HashSet<string>(["ORGANIZER", "STAFF"]),
                Permissions: new HashSet<string>(["activities.view", "activities.create", "attendance.manage"]),
                FacultyScopes: new HashSet<Guid>(),
                IsSchoolWideAdmin: false));

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var cacheService = new UserAccessCacheService(cache, provider.Object);
        var handler = new PermissionAuthorizationHandler(cacheService);

        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(JwtRegisteredClaimNames.Sub, userId.ToString())], "Bearer"));
        var requirement = new PermissionRequirement("activities.create");
        var authContext = new AuthorizationHandlerContext([requirement], principal, resource: null);

        await handler.HandleAsync(authContext);

        Assert.True(authContext.HasSucceeded);
    }

    [Fact]
    public async Task UserAccessCacheService_InvalidateUser_ImmediatelyReflectsLockStatus()
    {
        var userId = Guid.NewGuid();
        var isLocked = false;
        var providerCalls = 0;

        var provider = new Mock<IUserAccessProvider>();
        provider.Setup(p => p.GetSnapshotAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(() =>
            {
                providerCalls++;
                return new UserAccessSnapshot(
                    userId,
                    IsLocked: isLocked,
                    IsDeleted: false,
                    MustChangePassword: false,
                    Roles: new HashSet<string>(["STUDENT"]),
                    Permissions: new HashSet<string>(["activities.view"]),
                    FacultyScopes: new HashSet<Guid>(),
                    IsSchoolWideAdmin: false);
            });

        using var cache = new MemoryCache(new MemoryCacheOptions());
        var cacheService = new UserAccessCacheService(cache, provider.Object);
        var handler = new PermissionAuthorizationHandler(cacheService);
        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            [new Claim(JwtRegisteredClaimNames.Sub, userId.ToString())], "Bearer"));

        // 1st call: loads & caches
        var ctx1 = new AuthorizationHandlerContext([new PermissionRequirement("activities.view")], principal, null);
        await handler.HandleAsync(ctx1);
        Assert.True(ctx1.HasSucceeded);
        Assert.Equal(1, providerCalls);

        // 2nd call: hits cache
        var ctx2 = new AuthorizationHandlerContext([new PermissionRequirement("activities.view")], principal, null);
        await handler.HandleAsync(ctx2);
        Assert.True(ctx2.HasSucceeded);
        Assert.Equal(1, providerCalls);

        // Admin locks user & invalidates cache
        isLocked = true;
        cacheService.InvalidateUser(userId);

        // 3rd call: immediately rejected!
        var ctx3 = new AuthorizationHandlerContext([new PermissionRequirement("activities.view")], principal, null);
        await handler.HandleAsync(ctx3);
        Assert.False(ctx3.HasSucceeded);
        Assert.Equal(2, providerCalls);
    }

    [Fact]
    public void CurrentUserService_StaffScope_BlocksOtherFaculty_AdminAllowsAll()
    {
        var facultyA = Guid.NewGuid();
        var facultyB = Guid.NewGuid();

        var staffHttpContext = new DefaultHttpContext();
        staffHttpContext.Items[UserAccessCacheService.HttpContextItemKey] = new UserAccessSnapshot(
            Guid.NewGuid(),
            IsLocked: false,
            IsDeleted: false,
            MustChangePassword: false,
            Roles: new HashSet<string>(["STAFF"]),
            Permissions: new HashSet<string>(["activities.manage"]),
            FacultyScopes: new HashSet<Guid>([facultyA]),
            IsSchoolWideAdmin: false);

        var staffAccessor = new HttpContextAccessor { HttpContext = staffHttpContext };
        var staffCurrentUser = new CurrentUserService(staffAccessor);

        Assert.True(staffCurrentUser.CanManageFaculty(facultyA));
        Assert.False(staffCurrentUser.CanManageFaculty(facultyB));

        var adminHttpContext = new DefaultHttpContext();
        adminHttpContext.Items[UserAccessCacheService.HttpContextItemKey] = new UserAccessSnapshot(
            Guid.NewGuid(),
            IsLocked: false,
            IsDeleted: false,
            MustChangePassword: false,
            Roles: new HashSet<string>(["ADMIN"]),
            Permissions: new HashSet<string>(["roles.manage", "activities.manage"]),
            FacultyScopes: new HashSet<Guid>(),
            IsSchoolWideAdmin: true);

        var adminAccessor = new HttpContextAccessor { HttpContext = adminHttpContext };
        var adminCurrentUser = new CurrentUserService(adminAccessor);

        Assert.True(adminCurrentUser.CanManageFaculty(facultyA));
        Assert.True(adminCurrentUser.CanManageFaculty(facultyB));
    }
}
