using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Users.DTOs;
using CongNgheWeb.Domain.Entities;
using Dapper;
using Microsoft.EntityFrameworkCore;

namespace CongNgheWeb.Infrastructure.Persistence;

public sealed class UserManagementRepository : IUserManagementRepository
{
    private readonly AppDbContext _dbContext;
    private readonly IDbConnectionFactory _connectionFactory;

    public UserManagementRepository(AppDbContext dbContext, IDbConnectionFactory connectionFactory)
    {
        _dbContext = dbContext;
        _connectionFactory = connectionFactory;
    }

    public async Task<PagedResult<UserListItemDto>> GetUsersAsync(UserQueryParams query, CancellationToken cancellationToken = default)
    {
        var sortCol = query.SortBy?.ToLowerInvariant() switch
        {
            "studentcode" or "student_code" => "u.student_code",
            "email" => "u.email",
            "fullname" or "full_name" => "u.full_name",
            "islocked" or "is_locked" => "u.is_locked",
            _ => "u.created_at"
        };
        var sortDir = string.Equals(query.SortOrder, "asc", StringComparison.OrdinalIgnoreCase) ? "ASC" : "DESC";

        var conditions = new List<string> { "u.is_deleted = false" };
        if (query.FacultyId.HasValue) conditions.Add("u.faculty_id = @FacultyId");
        if (query.ClassId.HasValue) conditions.Add("u.class_id = @ClassId");
        if (query.IsLocked.HasValue) conditions.Add("u.is_locked = @IsLocked");
        if (query.RoleId.HasValue)
        {
            conditions.Add("EXISTS (SELECT 1 FROM user_roles urf WHERE urf.user_id = u.id AND urf.role_id = @RoleId)");
        }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            conditions.Add("(u.full_name ILIKE @Search OR u.email ILIKE @Search OR COALESCE(u.student_code, '') ILIKE @Search)");
        }

        var where = $"WHERE {string.Join(" AND ", conditions)}";
        var parameters = new
        {
            query.FacultyId,
            query.ClassId,
            query.RoleId,
            query.IsLocked,
            Search = string.IsNullOrWhiteSpace(query.Search) ? null : $"%{query.Search.Trim()}%",
            Offset = (query.Page - 1) * query.PageSize,
            query.PageSize
        };

        var fromSql = """
            FROM users u
            LEFT JOIN faculties f ON f.id = u.faculty_id
            LEFT JOIN classes c ON c.id = u.class_id
            LEFT JOIN cohorts co ON co.id = u.cohort_id
            """;

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var totalCount = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition($"SELECT COUNT(*) {fromSql} {where};", parameters, cancellationToken: cancellationToken));

        var userRows = (await conn.QueryAsync<UserListRow>(
            new CommandDefinition($"""
                SELECT
                    u.id AS Id,
                    u.student_code AS StudentCode,
                    u.email AS Email,
                    u.full_name AS FullName,
                    u.phone AS Phone,
                    u.faculty_id AS FacultyId,
                    f.code AS FacultyCode,
                    f.name AS FacultyName,
                    u.class_id AS ClassId,
                    c.code AS ClassCode,
                    u.cohort_id AS CohortId,
                    co.code AS CohortCode,
                    u.is_locked AS IsLocked,
                    u.must_change_password AS MustChangePassword,
                    u.created_at AS CreatedAt
                {fromSql}
                {where}
                ORDER BY {sortCol} {sortDir}, u.id ASC
                OFFSET @Offset LIMIT @PageSize;
                """,
                parameters,
                cancellationToken: cancellationToken))).ToList();

        if (userRows.Count == 0)
        {
            return new PagedResult<UserListItemDto>([], query.Page, query.PageSize, totalCount);
        }

        var userIds = userRows.Select(u => u.Id).ToArray();
        var roleRows = (await conn.QueryAsync<UserRoleLookupRow>(
            new CommandDefinition("""
                SELECT
                    ur.user_id AS UserId,
                    ur.role_id AS RoleId,
                    r.code AS RoleCode,
                    r.name AS RoleName,
                    r.scope_type AS ScopeType,
                    ur.faculty_id AS FacultyId,
                    f.code AS FacultyCode,
                    f.name AS FacultyName
                FROM user_roles ur
                INNER JOIN roles r ON r.id = ur.role_id
                LEFT JOIN faculties f ON f.id = ur.faculty_id
                WHERE ur.user_id = ANY(@UserIds)
                ORDER BY r.code ASC;
                """,
                new { UserIds = userIds },
                cancellationToken: cancellationToken))).ToList();

        var rolesByUser = roleRows
            .GroupBy(r => r.UserId)
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<UserRoleBriefDto>)g.Select(r => new UserRoleBriefDto(
                    r.RoleId, r.RoleCode, r.RoleName, r.ScopeType, r.FacultyId, r.FacultyCode, r.FacultyName)).ToList());

        var items = userRows.Select(u => new UserListItemDto(
            u.Id,
            u.StudentCode,
            u.Email,
            u.FullName,
            u.Phone,
            u.FacultyId,
            u.FacultyCode,
            u.FacultyName,
            u.ClassId,
            u.ClassCode,
            u.CohortId,
            u.CohortCode,
            u.IsLocked,
            u.MustChangePassword,
            new DateTimeOffset(DateTime.SpecifyKind(u.CreatedAt, DateTimeKind.Utc)),
            rolesByUser.TryGetValue(u.Id, out var rlist) ? rlist : [])).ToList();

        return new PagedResult<UserListItemDto>(items, query.Page, query.PageSize, totalCount);
    }

    public async Task<UserDetailDto?> GetUserDetailAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _dbContext.Users
            .AsNoTracking()
            .Include(u => u.Faculty)
            .Include(u => u.ClassRoom)
            .Include(u => u.Cohort)
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
                    .ThenInclude(r => r.RolePermissions)
                        .ThenInclude(rp => rp.Permission)
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Faculty)
            .FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, cancellationToken);

        if (user is null) return null;

        var roles = user.UserRoles
            .Select(ur => new UserRoleBriefDto(
                ur.RoleId,
                ur.Role.Code,
                ur.Role.Name,
                ur.Role.ScopeType,
                ur.FacultyId,
                ur.Faculty?.Code,
                ur.Faculty?.Name))
            .OrderBy(r => r.RoleCode, StringComparer.Ordinal)
            .ToList();

        var permissions = user.UserRoles
            .SelectMany(ur => ur.Role.RolePermissions)
            .Select(rp => rp.Permission.Code)
            .Distinct(StringComparer.Ordinal)
            .OrderBy(p => p, StringComparer.Ordinal)
            .ToList();

        return new UserDetailDto(
            user.Id,
            user.StudentCode,
            user.Email,
            user.FullName,
            user.AvatarUrl,
            user.Phone,
            user.Address,
            user.FacultyId,
            user.Faculty?.Code,
            user.Faculty?.Name,
            user.ClassId,
            user.ClassRoom?.Code,
            user.ClassRoom?.Name,
            user.CohortId,
            user.Cohort?.Code,
            user.Cohort?.Name,
            user.IsLocked,
            user.MustChangePassword,
            user.CreatedAt,
            roles,
            permissions);
    }

    public Task<User?> GetActiveUserByIdAsync(Guid userId, CancellationToken cancellationToken = default)
        => _dbContext.Users
            .Include(u => u.Faculty)
            .FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, cancellationToken);

    public Task<bool> EmailExistsAsync(string email, Guid? excludeUserId = null, CancellationToken cancellationToken = default)
    {
        var lowered = email.ToLowerInvariant();
        return _dbContext.Users.AnyAsync(
            u => !u.IsDeleted && u.Email.ToLower() == lowered && (!excludeUserId.HasValue || u.Id != excludeUserId.Value),
            cancellationToken);
    }

    public Task<bool> StudentCodeExistsAsync(string studentCode, Guid? excludeUserId = null, CancellationToken cancellationToken = default)
    {
        var lowered = studentCode.ToLowerInvariant();
        return _dbContext.Users.AnyAsync(
            u => !u.IsDeleted && u.StudentCode != null && u.StudentCode.ToLower() == lowered && (!excludeUserId.HasValue || u.Id != excludeUserId.Value),
            cancellationToken);
    }

    public async Task<HashSet<string>> GetExistingEmailsAsync(IEnumerable<string> emails, CancellationToken cancellationToken = default)
    {
        var lowered = emails.Select(e => e.ToLowerInvariant()).Distinct().ToList();
        if (lowered.Count == 0) return new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        var existing = await _dbContext.Users
            .AsNoTracking()
            .Where(u => !u.IsDeleted && lowered.Contains(u.Email.ToLower()))
            .Select(u => u.Email)
            .ToListAsync(cancellationToken);

        return new HashSet<string>(existing, StringComparer.OrdinalIgnoreCase);
    }

    public async Task<HashSet<string>> GetExistingStudentCodesAsync(IEnumerable<string> studentCodes, CancellationToken cancellationToken = default)
    {
        var lowered = studentCodes.Select(c => c.ToLowerInvariant()).Distinct().ToList();
        if (lowered.Count == 0) return new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        var existing = await _dbContext.Users
            .AsNoTracking()
            .Where(u => !u.IsDeleted && u.StudentCode != null && lowered.Contains(u.StudentCode.ToLower()))
            .Select(u => u.StudentCode!)
            .ToListAsync(cancellationToken);

        return new HashSet<string>(existing, StringComparer.OrdinalIgnoreCase);
    }

    public Task<Faculty?> GetFacultyByIdAsync(Guid facultyId, CancellationToken cancellationToken = default)
        => _dbContext.Faculties.AsNoTracking().FirstOrDefaultAsync(f => f.Id == facultyId, cancellationToken);

    public Task<ClassRoom?> GetClassWithRelationsByIdAsync(Guid classId, CancellationToken cancellationToken = default)
        => _dbContext.Classes
            .AsNoTracking()
            .Include(c => c.Faculty)
            .Include(c => c.Cohort)
            .FirstOrDefaultAsync(c => c.Id == classId, cancellationToken);

    public Task<Role?> GetRoleByCodeAsync(string code, CancellationToken cancellationToken = default)
    {
        var lowered = code.ToLowerInvariant();
        return _dbContext.Roles.AsNoTracking().FirstOrDefaultAsync(r => r.Code.ToLower() == lowered, cancellationToken);
    }

    public async Task<IReadOnlyList<Role>> GetRolesByIdsAsync(IEnumerable<Guid> roleIds, CancellationToken cancellationToken = default)
    {
        var ids = roleIds.Distinct().ToList();
        return await _dbContext.Roles
            .AsNoTracking()
            .Where(r => ids.Contains(r.Id))
            .ToListAsync(cancellationToken);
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

    public async Task<(decimal TotalDays, int TotalCount, IReadOnlyList<SocialWorkHistoryRawRow> Items)> GetSocialWorkSummaryDataAsync(
        Guid userId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);

        var totalDays = await conn.ExecuteScalarAsync<decimal>(
            new CommandDefinition("""
                SELECT COALESCE(SUM(days_awarded), 0.0)::numeric(10,1)
                FROM social_work_ledger
                WHERE user_id = @UserId
                  AND is_revoked = false
                  AND entry_type IN ('ACTIVITY_COMPLETED', 'APPEAL_APPROVED');
                """,
                new { UserId = userId },
                cancellationToken: cancellationToken));

        var totalCount = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition("""
                SELECT COUNT(*)
                FROM activity_registrations ar
                WHERE ar.user_id = @UserId;
                """,
                new { UserId = userId },
                cancellationToken: cancellationToken));

        var rows = await conn.QueryAsync<SocialWorkHistoryDbRow>(
            new CommandDefinition("""
                SELECT
                    ar.activity_id AS ActivityId,
                    a.title AS Title,
                    a.start_time AS StartTime,
                    ar.status AS RegistrationStatus,
                    COALESCE((
                        SELECT SUM(swl.days_awarded)
                        FROM social_work_ledger swl
                        WHERE swl.user_id = ar.user_id
                          AND swl.activity_id = ar.activity_id
                          AND swl.is_revoked = false
                          AND swl.entry_type IN ('ACTIVITY_COMPLETED', 'APPEAL_APPROVED')
                    ), 0.0)::numeric(10,1) AS DaysAwarded
                FROM activity_registrations ar
                INNER JOIN activities a ON a.id = ar.activity_id
                WHERE ar.user_id = @UserId
                ORDER BY a.start_time DESC, ar.registered_at DESC
                OFFSET @Offset LIMIT @PageSize;
                """,
                new { UserId = userId, Offset = (page - 1) * pageSize, PageSize = pageSize },
                cancellationToken: cancellationToken));

        var items = rows.Select(r => new SocialWorkHistoryRawRow(
            r.ActivityId,
            r.Title,
            new DateTimeOffset(DateTime.SpecifyKind(r.StartTime, DateTimeKind.Utc)),
            r.RegistrationStatus,
            r.DaysAwarded)).ToList();

        return (totalDays, totalCount, items);
    }

    private sealed class SocialWorkHistoryDbRow
    {
        public Guid ActivityId { get; set; }
        public string Title { get; set; } = string.Empty;
        public DateTime StartTime { get; set; }
        public string RegistrationStatus { get; set; } = string.Empty;
        public decimal DaysAwarded { get; set; }
    }

    private sealed class UserListRow
    {
        public Guid Id { get; init; }
        public string? StudentCode { get; init; }
        public string Email { get; init; } = string.Empty;
        public string FullName { get; init; } = string.Empty;
        public string? Phone { get; init; }
        public Guid? FacultyId { get; init; }
        public string? FacultyCode { get; init; }
        public string? FacultyName { get; init; }
        public Guid? ClassId { get; init; }
        public string? ClassCode { get; init; }
        public Guid? CohortId { get; init; }
        public string? CohortCode { get; init; }
        public bool IsLocked { get; init; }
        public bool MustChangePassword { get; init; }
        public DateTime CreatedAt { get; init; }
    }

    private sealed class UserRoleLookupRow
    {
        public Guid UserId { get; init; }
        public Guid RoleId { get; init; }
        public string RoleCode { get; init; } = string.Empty;
        public string RoleName { get; init; } = string.Empty;
        public string ScopeType { get; init; } = string.Empty;
        public Guid? FacultyId { get; init; }
        public string? FacultyCode { get; init; }
        public string? FacultyName { get; init; }
    }
}
