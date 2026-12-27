using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Roles.DTOs;
using CongNgheWeb.Domain.Entities;
using Dapper;
using Microsoft.EntityFrameworkCore;

namespace CongNgheWeb.Infrastructure.Persistence;

public sealed class RoleRepository : IRoleRepository
{
    private readonly AppDbContext _dbContext;
    private readonly IDbConnectionFactory _connectionFactory;

    public RoleRepository(AppDbContext dbContext, IDbConnectionFactory connectionFactory)
    {
        _dbContext = dbContext;
        _connectionFactory = connectionFactory;
    }

    public async Task<PagedResult<RoleListItemDto>> GetRolesAsync(RoleQueryParams query, CancellationToken cancellationToken = default)
    {
        var sortColumn = query.SortBy?.ToLowerInvariant() switch
        {
            "name" => "r.name",
            "scopetype" or "scope_type" => "r.scope_type",
            "issystem" or "is_system" => "r.is_system",
            _ => "r.code"
        };
        var sortDirection = string.Equals(query.SortOrder, "desc", StringComparison.OrdinalIgnoreCase) ? "DESC" : "ASC";

        var whereClause = string.IsNullOrWhiteSpace(query.Search)
            ? string.Empty
            : "WHERE r.code ILIKE @Search OR r.name ILIKE @Search";

        var countSql = $"SELECT COUNT(*) FROM roles r {whereClause};";
        var dataSql = $"""
            SELECT
                r.id AS Id,
                r.code AS Code,
                r.name AS Name,
                r.scope_type AS ScopeType,
                r.is_system AS IsSystem,
                (SELECT COUNT(*)::int FROM role_permissions rp WHERE rp.role_id = r.id) AS PermissionCount,
                (SELECT COUNT(DISTINCT ur.user_id)::int
                 FROM user_roles ur
                 INNER JOIN users u ON u.id = ur.user_id
                 WHERE ur.role_id = r.id AND u.is_deleted = false) AS UserCount
            FROM roles r
            {whereClause}
            ORDER BY {sortColumn} {sortDirection}, r.id ASC
            OFFSET @Offset LIMIT @PageSize;
            """;

        var parameters = new
        {
            Search = string.IsNullOrWhiteSpace(query.Search) ? null : $"%{query.Search.Trim()}%",
            Offset = (query.Page - 1) * query.PageSize,
            query.PageSize
        };

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var totalCount = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken));
        var items = (await conn.QueryAsync<RoleListItemDto>(
            new CommandDefinition(dataSql, parameters, cancellationToken: cancellationToken))).ToList();

        return new PagedResult<RoleListItemDto>(items, query.Page, query.PageSize, totalCount);
    }

    public async Task<RoleDetailDto?> GetRoleDetailAsync(Guid roleId, CancellationToken cancellationToken = default)
    {
        var role = await _dbContext.Roles
            .AsNoTracking()
            .Include(r => r.RolePermissions)
            .FirstOrDefaultAsync(r => r.Id == roleId, cancellationToken);

        if (role is null) return null;

        return new RoleDetailDto(
            role.Id,
            role.Code,
            role.Name,
            role.ScopeType,
            role.IsSystem,
            role.RolePermissions.Select(rp => rp.PermissionId).ToList());
    }

    public async Task<IReadOnlyList<PermissionDto>> GetAllPermissionsAsync(CancellationToken cancellationToken = default)
    {
        return await _dbContext.Permissions
            .AsNoTracking()
            .OrderBy(p => p.Module)
            .ThenBy(p => p.Code)
            .Select(p => new PermissionDto(p.Id, p.Code, p.Module, p.Description))
            .ToListAsync(cancellationToken);
    }

    public Task<Role?> GetRoleByIdAsync(Guid roleId, CancellationToken cancellationToken = default)
        => _dbContext.Roles.FirstOrDefaultAsync(r => r.Id == roleId, cancellationToken);

    public Task<bool> RoleCodeExistsAsync(string code, Guid? excludeRoleId = null, CancellationToken cancellationToken = default)
    {
        var lowered = code.ToLowerInvariant();
        return _dbContext.Roles.AnyAsync(
            r => r.Code.ToLower() == lowered && (!excludeRoleId.HasValue || r.Id != excludeRoleId.Value),
            cancellationToken);
    }

    public Task<int> CountRoleUsersAsync(Guid roleId, CancellationToken cancellationToken = default)
    {
        return _dbContext.UserRoles
            .Where(ur => ur.RoleId == roleId && !ur.User.IsDeleted)
            .Select(ur => ur.UserId)
            .Distinct()
            .CountAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Permission>> GetPermissionsByIdsAsync(IEnumerable<Guid> permissionIds, CancellationToken cancellationToken = default)
    {
        var ids = permissionIds.Distinct().ToList();
        return await _dbContext.Permissions
            .AsNoTracking()
            .Where(p => ids.Contains(p.Id))
            .ToListAsync(cancellationToken);
    }

    public async Task ReplaceRolePermissionsAsync(Guid roleId, IEnumerable<Guid> permissionIds, CancellationToken cancellationToken = default)
    {
        var existing = await _dbContext.RolePermissions
            .Where(rp => rp.RoleId == roleId)
            .ToListAsync(cancellationToken);

        _dbContext.RolePermissions.RemoveRange(existing);

        var nextLinks = permissionIds
            .Distinct()
            .Select(pid => new RolePermission { RoleId = roleId, PermissionId = pid });

        await _dbContext.RolePermissions.AddRangeAsync(nextLinks, cancellationToken);
    }

    public Task<User?> GetActiveUserByIdAsync(Guid userId, CancellationToken cancellationToken = default)
        => _dbContext.Users.FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, cancellationToken);

    public async Task<IReadOnlyList<Role>> GetRolesByIdsAsync(IEnumerable<Guid> roleIds, CancellationToken cancellationToken = default)
    {
        var ids = roleIds.Distinct().ToList();
        return await _dbContext.Roles
            .AsNoTracking()
            .Where(r => ids.Contains(r.Id))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlySet<Guid>> GetExistingFacultyIdsAsync(IEnumerable<Guid> facultyIds, CancellationToken cancellationToken = default)
    {
        var ids = facultyIds.Distinct().ToList();
        var existing = await _dbContext.Faculties
            .AsNoTracking()
            .Where(f => ids.Contains(f.Id))
            .Select(f => f.Id)
            .ToListAsync(cancellationToken);

        return existing.ToHashSet();
    }

    public Task<bool> UserHasRoleCodeAsync(Guid userId, string roleCode, CancellationToken cancellationToken = default)
    {
        var lowered = roleCode.ToLowerInvariant();
        return _dbContext.UserRoles.AnyAsync(
            ur => ur.UserId == userId && ur.Role.Code.ToLower() == lowered,
            cancellationToken);
    }

    public Task<int> CountActiveAdminUsersExcludingAsync(Guid excludeUserId, CancellationToken cancellationToken = default)
    {
        return _dbContext.UserRoles
            .Where(ur =>
                ur.UserId != excludeUserId &&
                ur.Role.Code == "ADMIN" &&
                !ur.User.IsDeleted &&
                !ur.User.IsLocked)
            .Select(ur => ur.UserId)
            .Distinct()
            .CountAsync(cancellationToken);
    }

    public async Task ReplaceUserRolesAsync(Guid userId, IEnumerable<UserRole> newRoles, CancellationToken cancellationToken = default)
    {
        var existing = await _dbContext.UserRoles
            .Where(ur => ur.UserId == userId)
            .ToListAsync(cancellationToken);

        _dbContext.UserRoles.RemoveRange(existing);
        await _dbContext.UserRoles.AddRangeAsync(newRoles, cancellationToken);
    }

    public async Task<IReadOnlyList<UserRoleAssignmentDto>> GetUserRoleAssignmentsAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        return await _dbContext.UserRoles
            .AsNoTracking()
            .Where(ur => ur.UserId == userId)
            .Select(ur => new UserRoleAssignmentDto(
                ur.RoleId,
                ur.Role.Code,
                ur.Role.Name,
                ur.Role.ScopeType,
                ur.FacultyId,
                ur.Faculty != null ? ur.Faculty.Code : null,
                ur.Faculty != null ? ur.Faculty.Name : null))
            .ToListAsync(cancellationToken);
    }
}
