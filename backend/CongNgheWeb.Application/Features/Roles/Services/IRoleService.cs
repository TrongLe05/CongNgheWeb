using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Roles.DTOs;

namespace CongNgheWeb.Application.Features.Roles.Services;

public interface IRoleService
{
    Task<PagedResult<RoleListItemDto>> GetRolesAsync(RoleQueryParams query, CancellationToken cancellationToken = default);
    Task<RoleDetailDto> GetRoleByIdAsync(Guid roleId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PermissionGroupDto>> GetPermissionsGroupedAsync(CancellationToken cancellationToken = default);
    Task<RoleDetailDto> CreateRoleAsync(CreateRoleRequest request, Guid? actorId, CancellationToken cancellationToken = default);
    Task<RoleDetailDto> UpdateRoleAsync(Guid roleId, UpdateRoleRequest request, Guid? actorId, CancellationToken cancellationToken = default);
    Task DeleteRoleAsync(Guid roleId, Guid? actorId, CancellationToken cancellationToken = default);
    Task<RoleDetailDto> UpdateRolePermissionsAsync(Guid roleId, UpdateRolePermissionsRequest request, Guid? actorId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<UserRoleAssignmentDto>> UpdateUserRolesAsync(Guid userId, UpdateUserRolesRequest request, Guid? actorId, CancellationToken cancellationToken = default);
}
