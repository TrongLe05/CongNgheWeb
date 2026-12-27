using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Roles.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Common.Interfaces;

public interface IRoleRepository
{
    Task<PagedResult<RoleListItemDto>> GetRolesAsync(RoleQueryParams query, CancellationToken cancellationToken = default);
    Task<RoleDetailDto?> GetRoleDetailAsync(Guid roleId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PermissionDto>> GetAllPermissionsAsync(CancellationToken cancellationToken = default);
    Task<Role?> GetRoleByIdAsync(Guid roleId, CancellationToken cancellationToken = default);
    Task<bool> RoleCodeExistsAsync(string code, Guid? excludeRoleId = null, CancellationToken cancellationToken = default);
    Task<int> CountRoleUsersAsync(Guid roleId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Permission>> GetPermissionsByIdsAsync(IEnumerable<Guid> permissionIds, CancellationToken cancellationToken = default);
    Task ReplaceRolePermissionsAsync(Guid roleId, IEnumerable<Guid> permissionIds, CancellationToken cancellationToken = default);
    Task<User?> GetActiveUserByIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Role>> GetRolesByIdsAsync(IEnumerable<Guid> roleIds, CancellationToken cancellationToken = default);
    Task<IReadOnlySet<Guid>> GetExistingFacultyIdsAsync(IEnumerable<Guid> facultyIds, CancellationToken cancellationToken = default);
    Task<bool> UserHasRoleCodeAsync(Guid userId, string roleCode, CancellationToken cancellationToken = default);
    Task<int> CountActiveAdminUsersExcludingAsync(Guid excludeUserId, CancellationToken cancellationToken = default);
    Task ReplaceUserRolesAsync(Guid userId, IEnumerable<UserRole> newRoles, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<UserRoleAssignmentDto>> GetUserRoleAssignmentsAsync(Guid userId, CancellationToken cancellationToken = default);
}
