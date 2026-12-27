using CongNgheWeb.Application.Common.Models;

namespace CongNgheWeb.Application.Features.Roles.DTOs;

public sealed record RoleListItemDto(
    Guid Id,
    string Code,
    string Name,
    string ScopeType,
    bool IsSystem,
    int PermissionCount,
    int UserCount);

public sealed record RoleDetailDto(
    Guid Id,
    string Code,
    string Name,
    string ScopeType,
    bool IsSystem,
    IReadOnlyList<Guid> PermissionIds);

public sealed record PermissionDto(
    Guid Id,
    string Code,
    string Module,
    string Description);

public sealed record PermissionGroupDto(
    string Module,
    IReadOnlyList<PermissionDto> Permissions);

public sealed record RoleQueryParams(
    string? Search = null,
    string? SortBy = null,
    string? SortOrder = null,
    int Page = 1,
    int PageSize = 20);

public sealed record CreateRoleRequest(
    string Code,
    string Name,
    string ScopeType);

public sealed record UpdateRoleRequest(
    string Code,
    string Name,
    string ScopeType);

public sealed record UpdateRolePermissionsRequest(
    IReadOnlyList<Guid> PermissionIds);

public sealed record UserRoleAssignmentItem(
    Guid RoleId,
    Guid? FacultyId);

public sealed record UpdateUserRolesRequest(
    IReadOnlyList<UserRoleAssignmentItem> Assignments);

public sealed record UserRoleAssignmentDto(
    Guid RoleId,
    string RoleCode,
    string RoleName,
    string ScopeType,
    Guid? FacultyId,
    string? FacultyCode,
    string? FacultyName);
