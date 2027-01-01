using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using CongNgheWeb.Application.Common.Interfaces;

namespace CongNgheWeb.API.Authorization;

public sealed class CurrentUserService : ICurrentUserService
{
    private static readonly IReadOnlySet<string> EmptyStrings = new HashSet<string>(StringComparer.Ordinal);
    private static readonly IReadOnlySet<Guid> EmptyGuids = new HashSet<Guid>();

    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    private UserAccessSnapshot? Snapshot
        => _httpContextAccessor.HttpContext?.Items.TryGetValue(UserAccessCacheService.HttpContextItemKey, out var item) == true
            ? item as UserAccessSnapshot
            : null;

    public Guid? UserId
    {
        get
        {
            if (Snapshot is not null) return Snapshot.UserId;
            var user = _httpContextAccessor.HttpContext?.User;
            var sub = user?.FindFirstValue(JwtRegisteredClaimNames.Sub)
                ?? user?.FindFirstValue(ClaimTypes.NameIdentifier);
            return Guid.TryParse(sub, out var id) ? id : null;
        }
    }

    public bool IsAuthenticated => _httpContextAccessor.HttpContext?.User.Identity?.IsAuthenticated == true || Snapshot is not null;

    public IReadOnlySet<string> Roles => Snapshot?.Roles ?? EmptyStrings;

    public IReadOnlySet<string> Permissions => Snapshot?.Permissions ?? EmptyStrings;

    public IReadOnlySet<Guid> FacultyScopes => Snapshot?.FacultyScopes ?? EmptyGuids;

    public bool IsSchoolWideAdmin => Snapshot?.IsSchoolWideAdmin ?? false;

    public bool HasPermission(string permissionCode) => Permissions.Contains(permissionCode);

    public bool CanManageFaculty(Guid facultyId) => IsSchoolWideAdmin || FacultyScopes.Contains(facultyId);
}
