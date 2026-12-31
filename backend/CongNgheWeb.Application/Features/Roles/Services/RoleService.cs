using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Roles.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Features.Roles.Services;

public sealed class RoleService : IRoleService
{
    private static readonly HashSet<string> ValidScopeTypes = new(StringComparer.Ordinal)
    {
        "SCHOOL", "FACULTY", "EXTERNAL", "SELF"
    };

    private readonly IRoleRepository _roleRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPermissionCacheInvalidator _cacheInvalidator;
    private readonly IAuditWriter _auditWriter;

    public RoleService(
        IRoleRepository roleRepository,
        IUnitOfWork unitOfWork,
        IPermissionCacheInvalidator cacheInvalidator,
        IAuditWriter auditWriter)
    {
        _roleRepository = roleRepository;
        _unitOfWork = unitOfWork;
        _cacheInvalidator = cacheInvalidator;
        _auditWriter = auditWriter;
    }

    public Task<PagedResult<RoleListItemDto>> GetRolesAsync(RoleQueryParams query, CancellationToken cancellationToken = default)
    {
        var normalized = query with
        {
            Page = Math.Max(1, query.Page),
            PageSize = Math.Clamp(query.PageSize, 1, 100)
        };
        return _roleRepository.GetRolesAsync(normalized, cancellationToken);
    }

    public async Task<RoleDetailDto> GetRoleByIdAsync(Guid roleId, CancellationToken cancellationToken = default)
    {
        var detail = await _roleRepository.GetRoleDetailAsync(roleId, cancellationToken);
        if (detail is null)
        {
            throw new NotFoundException("Không tìm thấy vai trò.");
        }

        return detail;
    }

    public async Task<IReadOnlyList<PermissionGroupDto>> GetPermissionsGroupedAsync(CancellationToken cancellationToken = default)
    {
        var permissions = await _roleRepository.GetAllPermissionsAsync(cancellationToken);
        return permissions
            .GroupBy(p => p.Module)
            .OrderBy(g => g.Key, StringComparer.OrdinalIgnoreCase)
            .Select(g => new PermissionGroupDto(
                g.Key,
                g.OrderBy(p => p.Code, StringComparer.OrdinalIgnoreCase).ToList()))
            .ToList();
    }

    public async Task<RoleDetailDto> CreateRoleAsync(
        CreateRoleRequest request,
        Guid? actorId,
        CancellationToken cancellationToken = default)
    {
        var code = NormalizeCode(request.Code);
        var name = NormalizeName(request.Name);
        var scopeType = NormalizeScopeType(request.ScopeType);

        if (await _roleRepository.RoleCodeExistsAsync(code, null, cancellationToken))
        {
            throw new ConflictException($"Mã vai trò '{code}' đã tồn tại.");
        }

        var role = new Role
        {
            Code = code,
            Name = name,
            ScopeType = scopeType,
            IsSystem = false
        };

        await _unitOfWork.Repository<Role>().AddAsync(role, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            actorId,
            "ROLE_CREATE",
            "Role",
            role.Id.ToString(),
            afterData: new { role.Code, role.Name, role.ScopeType },
            cancellationToken: cancellationToken);

        return new RoleDetailDto(role.Id, role.Code, role.Name, role.ScopeType, role.IsSystem, []);
    }

    public async Task<RoleDetailDto> UpdateRoleAsync(
        Guid roleId,
        UpdateRoleRequest request,
        Guid? actorId,
        CancellationToken cancellationToken = default)
    {
        var role = await _roleRepository.GetRoleByIdAsync(roleId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy vai trò.");

        var code = NormalizeCode(request.Code);
        var name = NormalizeName(request.Name);
        var scopeType = NormalizeScopeType(request.ScopeType);

        if (role.IsSystem &&
            (!string.Equals(role.Code, code, StringComparison.OrdinalIgnoreCase) ||
             !string.Equals(role.ScopeType, scopeType, StringComparison.OrdinalIgnoreCase)))
        {
            throw new ConflictException("Không thể xóa hoặc sửa mã/phạm vi của vai trò hệ thống.");
        }

        if (!string.Equals(role.Code, code, StringComparison.OrdinalIgnoreCase) &&
            await _roleRepository.RoleCodeExistsAsync(code, roleId, cancellationToken))
        {
            throw new ConflictException($"Mã vai trò '{code}' đã tồn tại.");
        }

        var before = new { role.Code, role.Name, role.ScopeType };
        role.Code = role.IsSystem ? role.Code : code;
        role.Name = name;
        role.ScopeType = role.IsSystem ? role.ScopeType : scopeType;

        _unitOfWork.Repository<Role>().Update(role);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        _cacheInvalidator.InvalidateAll();

        await _auditWriter.WriteAsync(
            actorId,
            "ROLE_UPDATE",
            "Role",
            role.Id.ToString(),
            beforeData: before,
            afterData: new { role.Code, role.Name, role.ScopeType },
            cancellationToken: cancellationToken);

        return await _roleRepository.GetRoleDetailAsync(roleId, cancellationToken)
            ?? new RoleDetailDto(role.Id, role.Code, role.Name, role.ScopeType, role.IsSystem, []);
    }

    public async Task DeleteRoleAsync(Guid roleId, Guid? actorId, CancellationToken cancellationToken = default)
    {
        var role = await _roleRepository.GetRoleByIdAsync(roleId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy vai trò.");

        if (role.IsSystem)
        {
            throw new ConflictException("Không thể xóa hoặc sửa mã/phạm vi của vai trò hệ thống.");
        }

        var assignedUsers = await _roleRepository.CountRoleUsersAsync(roleId, cancellationToken);
        if (assignedUsers > 0)
        {
            throw new ConflictException("Không thể xóa vai trò đang có người dùng sử dụng.");
        }

        _unitOfWork.Repository<Role>().Remove(role);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        _cacheInvalidator.InvalidateAll();

        await _auditWriter.WriteAsync(
            actorId,
            "ROLE_DELETE",
            "Role",
            role.Id.ToString(),
            beforeData: new { role.Code, role.Name, role.ScopeType },
            cancellationToken: cancellationToken);
    }

    public async Task<RoleDetailDto> UpdateRolePermissionsAsync(
        Guid roleId,
        UpdateRolePermissionsRequest request,
        Guid? actorId,
        CancellationToken cancellationToken = default)
    {
        var role = await _roleRepository.GetRoleByIdAsync(roleId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy vai trò.");

        var requestedIds = (request.PermissionIds ?? [])
            .Distinct()
            .ToList();

        var permissions = requestedIds.Count > 0
            ? await _roleRepository.GetPermissionsByIdsAsync(requestedIds, cancellationToken)
            : [];

        if (permissions.Count != requestedIds.Count)
        {
            throw new BadRequestException("Danh sách quyền chứa mã quyền không tồn tại.");
        }

        if (string.Equals(role.Code, "ADMIN", StringComparison.OrdinalIgnoreCase) &&
            !permissions.Any(p => string.Equals(p.Code, "roles.manage", StringComparison.OrdinalIgnoreCase)))
        {
            throw new ConflictException("Không thể gỡ quyền 'roles.manage' khỏi vai trò ADMIN.");
        }

        await using var tx = await _unitOfWork.BeginTransactionAsync(cancellationToken);
        await _roleRepository.ReplaceRolePermissionsAsync(roleId, requestedIds, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        _cacheInvalidator.InvalidateAll();

        await _auditWriter.WriteAsync(
            actorId,
            "ROLE_PERMISSIONS_UPDATE",
            "Role",
            roleId.ToString(),
            afterData: new { PermissionIds = requestedIds },
            cancellationToken: cancellationToken);

        return await _roleRepository.GetRoleDetailAsync(roleId, cancellationToken)
            ?? new RoleDetailDto(role.Id, role.Code, role.Name, role.ScopeType, role.IsSystem, requestedIds);
    }

    public async Task<IReadOnlyList<UserRoleAssignmentDto>> UpdateUserRolesAsync(
        Guid userId,
        UpdateUserRolesRequest request,
        Guid? actorId,
        CancellationToken cancellationToken = default)
    {
        _ = await _roleRepository.GetActiveUserByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy người dùng.");

        var assignments = (request.Assignments ?? [])
            .GroupBy(a => (a.RoleId, a.FacultyId))
            .Select(g => g.First())
            .ToList();

        var roleIds = assignments.Select(a => a.RoleId).Distinct().ToList();
        var roles = roleIds.Count > 0
            ? await _roleRepository.GetRolesByIdsAsync(roleIds, cancellationToken)
            : [];

        if (roles.Count != roleIds.Count)
        {
            throw new NotFoundException("Một hoặc nhiều vai trò không tồn tại.");
        }

        var roleMap = roles.ToDictionary(r => r.Id);

        // Validate FACULTY scope requires facultyId
        foreach (var item in assignments)
        {
            var role = roleMap[item.RoleId];
            if (string.Equals(role.ScopeType, "FACULTY", StringComparison.OrdinalIgnoreCase) && item.FacultyId is null)
            {
                throw new BadRequestException($"Vai trò '{role.Name}' có phạm vi Khoa nên bắt buộc phải chọn Khoa.");
            }
        }

        // Validate all referenced facultyIds exist
        var facultyIds = assignments
            .Where(a => a.FacultyId.HasValue)
            .Select(a => a.FacultyId!.Value)
            .Distinct()
            .ToList();

        if (facultyIds.Count > 0)
        {
            var existingFacultyIds = await _roleRepository.GetExistingFacultyIdsAsync(facultyIds, cancellationToken);
            if (existingFacultyIds.Count != facultyIds.Count)
            {
                throw new NotFoundException("Một hoặc nhiều Khoa trong phạm vi gán vai trò không tồn tại.");
            }
        }

        // Prevent removing ADMIN from the last active Admin
        var currentlyHasAdmin = await _roleRepository.UserHasRoleCodeAsync(userId, "ADMIN", cancellationToken);
        var willKeepAdmin = assignments.Any(a =>
            string.Equals(roleMap[a.RoleId].Code, "ADMIN", StringComparison.OrdinalIgnoreCase));

        if (currentlyHasAdmin && !willKeepAdmin)
        {
            var remainingAdmins = await _roleRepository.CountActiveAdminUsersExcludingAsync(userId, cancellationToken);
            if (remainingAdmins <= 0)
            {
                throw new ConflictException("Không thể gỡ vai trò ADMIN khỏi tài khoản quản trị hoạt động cuối cùng.");
            }
        }

        var newUserRoles = assignments
            .Select(a =>
            {
                var role = roleMap[a.RoleId];
                var effectiveFacultyId = string.Equals(role.ScopeType, "FACULTY", StringComparison.OrdinalIgnoreCase)
                    ? a.FacultyId
                    : null;
                return (RoleId: a.RoleId, FacultyId: effectiveFacultyId);
            })
            .Distinct()
            .Select(x => new UserRole
            {
                UserId = userId,
                RoleId = x.RoleId,
                FacultyId = x.FacultyId
            })
            .ToList();

        await using var tx = await _unitOfWork.BeginTransactionAsync(cancellationToken);
        await _roleRepository.ReplaceUserRolesAsync(userId, newUserRoles, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        _cacheInvalidator.InvalidateUser(userId);

        await _auditWriter.WriteAsync(
            actorId,
            "USER_ROLES_UPDATE",
            "User",
            userId.ToString(),
            afterData: assignments,
            cancellationToken: cancellationToken);

        return await _roleRepository.GetUserRoleAssignmentsAsync(userId, cancellationToken);
    }

    private static string NormalizeCode(string? raw)
    {
        var code = raw?.Trim().ToUpperInvariant() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(code) || code.Length > 50)
        {
            throw new BadRequestException("Mã vai trò là bắt buộc và không vượt quá 50 ký tự.");
        }
        return code;
    }

    private static string NormalizeName(string? raw)
    {
        var name = raw?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(name) || name.Length > 150)
        {
            throw new BadRequestException("Tên vai trò là bắt buộc và không vượt quá 150 ký tự.");
        }
        return name;
    }

    private static string NormalizeScopeType(string? raw)
    {
        var scope = raw?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!ValidScopeTypes.Contains(scope))
        {
            throw new BadRequestException("Phạm vi vai trò không hợp lệ (chỉ chấp nhận SCHOOL, FACULTY, EXTERNAL, SELF).");
        }
        return scope;
    }
}
