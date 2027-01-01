using System.Text;
using System.Text.Json;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Registrations.DTOs;
using CongNgheWeb.Domain.Entities;
using Dapper;
using Microsoft.EntityFrameworkCore;

namespace CongNgheWeb.Infrastructure.Persistence;

public sealed class RegistrationRepository : IRegistrationRepository
{
    private readonly AppDbContext _dbContext;
    private readonly IDbConnectionFactory _connectionFactory;

    public RegistrationRepository(AppDbContext dbContext, IDbConnectionFactory connectionFactory)
    {
        _dbContext = dbContext;
        _connectionFactory = connectionFactory;
    }

    public Task<Activity?> GetActivityForUpdateAsync(Guid activityId, CancellationToken cancellationToken = default)
        => _dbContext.Activities
            .FromSqlInterpolated($"SELECT * FROM activities WHERE id = {activityId} FOR UPDATE")
            .Include(a => a.Whitelists)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<Activity?> GetActivityWithWhitelistsAsync(Guid activityId, CancellationToken cancellationToken = default)
        => _dbContext.Activities
            .Include(a => a.Whitelists)
            .FirstOrDefaultAsync(a => a.Id == activityId, cancellationToken);

    public async Task<UserRegistrationContext?> GetUserContextAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _dbContext.Users
            .AsNoTracking()
            .Include(u => u.Faculty)
            .Include(u => u.ClassRoom)
            .Include(u => u.Cohort)
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted, cancellationToken);

        if (user is null) return null;

        var roles = user.UserRoles
            .Where(ur => ur.Role is not null)
            .Select(ur => ur.Role.Code)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        return new UserRegistrationContext(
            user.Id,
            user.StudentCode,
            user.Email,
            user.FacultyId,
            user.Faculty?.Code,
            user.ClassId,
            user.ClassRoom?.Code,
            user.CohortId,
            user.Cohort?.Code,
            roles);
    }

    public Task<ActivityRegistration?> GetRegistrationAsync(Guid activityId, Guid userId, CancellationToken cancellationToken = default)
        => _dbContext.ActivityRegistrations
            .FirstOrDefaultAsync(r => r.ActivityId == activityId && r.UserId == userId, cancellationToken);

    public Task<ActivityRegistration?> GetRegistrationByIdAsync(Guid activityId, Guid registrationId, CancellationToken cancellationToken = default)
        => _dbContext.ActivityRegistrations
            .FirstOrDefaultAsync(r => r.ActivityId == activityId && r.Id == registrationId, cancellationToken);

    public async Task<string?> FindOverlappingActivityTitleAsync(
        Guid userId,
        Guid excludeActivityId,
        DateTimeOffset startTime,
        DateTimeOffset endTime,
        CancellationToken cancellationToken = default)
    {
        return await _dbContext.ActivityRegistrations
            .AsNoTracking()
            .Where(r => r.UserId == userId &&
                        r.ActivityId != excludeActivityId &&
                        r.Status == "REGISTERED" &&
                        r.Activity.Status != "CANCELLED" &&
                        r.Activity.StartTime < endTime &&
                        r.Activity.EndTime > startTime)
            .Select(r => r.Activity.Title)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public Task<int> CountNormalRegisteredAsync(Guid activityId, CancellationToken cancellationToken = default)
        => _dbContext.ActivityRegistrations.CountAsync(
            r => r.ActivityId == activityId &&
                 r.Status == "REGISTERED" &&
                 r.RegistrationType != "WHITELIST_SEPARATE",
            cancellationToken);

    public Task<int> CountSeparateQuotaRegisteredAsync(Guid activityId, CancellationToken cancellationToken = default)
        => _dbContext.ActivityRegistrations.CountAsync(
            r => r.ActivityId == activityId &&
                 r.Status == "REGISTERED" &&
                 r.RegistrationType == "WHITELIST_SEPARATE",
            cancellationToken);

    public Task<int> CountWaitlistedAsync(Guid activityId, CancellationToken cancellationToken = default)
        => _dbContext.ActivityRegistrations.CountAsync(
            r => r.ActivityId == activityId && r.Status == "WAITLISTED",
            cancellationToken);

    public async Task<int?> GetWaitlistPositionAsync(Guid activityId, Guid userId, CancellationToken cancellationToken = default)
    {
        var ids = await _dbContext.ActivityRegistrations
            .AsNoTracking()
            .Where(r => r.ActivityId == activityId && r.Status == "WAITLISTED")
            .OrderBy(r => r.RegisteredAt)
            .ThenBy(r => r.Id)
            .Select(r => r.UserId)
            .ToListAsync(cancellationToken);

        var idx = ids.IndexOf(userId);
        return idx >= 0 ? idx + 1 : null;
    }

    public async Task<IReadOnlyList<ActivityRegistration>> GetWaitlistQueueAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        return await _dbContext.ActivityRegistrations
            .Where(r => r.ActivityId == activityId && r.Status == "WAITLISTED")
            .OrderBy(r => r.RegisteredAt)
            .ThenBy(r => r.Id)
            .ToListAsync(cancellationToken);
    }

    public async Task<PagedResult<RegistrationListItemDto>> GetRegistrationsPagedAsync(
        Guid activityId,
        RegistrationQueryParams query,
        CancellationToken cancellationToken = default)
    {
        var whereClauses = new List<string> { "r.activity_id = @ActivityId" };
        var parameters = new DynamicParameters();
        parameters.Add("ActivityId", activityId);
        parameters.Add("Offset", (query.Page - 1) * query.PageSize);
        parameters.Add("PageSize", query.PageSize);

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            parameters.Add("Status", query.Status.Trim().ToUpperInvariant());
            whereClauses.Add("r.status = @Status");
        }

        if (!string.IsNullOrWhiteSpace(query.RegistrationType))
        {
            parameters.Add("RegistrationType", query.RegistrationType.Trim().ToUpperInvariant());
            whereClauses.Add("r.registration_type = @RegistrationType");
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            parameters.Add("Search", $"%{query.Search.Trim()}%");
            whereClauses.Add("(u.full_name ILIKE @Search OR COALESCE(u.student_code, '') ILIKE @Search OR u.email ILIKE @Search)");
        }

        var whereSql = $"WHERE {string.Join(" AND ", whereClauses)}";
        var sortCol = query.SortBy?.ToLowerInvariant() switch
        {
            "fullname" or "full_name" => "u.full_name",
            "studentcode" or "student_code" => "u.student_code",
            "status" => "r.status",
            _ => "r.registered_at"
        };
        var sortDir = string.Equals(query.SortOrder, "desc", StringComparison.OrdinalIgnoreCase) ? "DESC" : "ASC";

        var countSql = $"SELECT COUNT(*) FROM activity_registrations r INNER JOIN users u ON u.id = r.user_id {whereSql};";
        var itemsSql = new StringBuilder()
            .AppendLine("SELECT")
            .AppendLine("    r.id AS Id,")
            .AppendLine("    r.activity_id AS ActivityId,")
            .AppendLine("    r.user_id AS UserId,")
            .AppendLine("    u.student_code AS StudentCode,")
            .AppendLine("    u.full_name AS FullName,")
            .AppendLine("    u.email AS Email,")
            .AppendLine("    c.name AS ClassName,")
            .AppendLine("    f.name AS FacultyName,")
            .AppendLine("    r.registration_type AS RegistrationType,")
            .AppendLine("    r.status AS Status,")
            .AppendLine("    r.cancel_reason AS CancelReason,")
            .AppendLine("    r.cancel_evidence_urls::text AS CancelEvidenceUrlsJson,")
            .AppendLine("    r.cancel_reviewer_note AS CancelReviewerNote,")
            .AppendLine("    r.registered_at AS RegisteredAt")
            .AppendLine("FROM activity_registrations r")
            .AppendLine("INNER JOIN users u ON u.id = r.user_id")
            .AppendLine("LEFT JOIN classes c ON c.id = u.class_id")
            .AppendLine("LEFT JOIN faculties f ON f.id = u.faculty_id")
            .AppendLine(whereSql)
            .AppendLine($"ORDER BY {sortCol} {sortDir}, r.id ASC")
            .AppendLine("OFFSET @Offset LIMIT @PageSize;")
            .ToString();

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var total = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken));
        var rows = await conn.QueryAsync<RegistrationRow>(
            new CommandDefinition(itemsSql, parameters, cancellationToken: cancellationToken));

        var items = rows.Select(MapRow).ToList();
        return new PagedResult<RegistrationListItemDto>(items, query.Page, query.PageSize, total);
    }

    public async Task<IReadOnlyList<RegistrationListItemDto>> GetAllRegistrationsForExportAsync(
        Guid activityId,
        CancellationToken cancellationToken = default)
    {
        const string sql = """
            SELECT
                r.id AS Id,
                r.activity_id AS ActivityId,
                r.user_id AS UserId,
                u.student_code AS StudentCode,
                u.full_name AS FullName,
                u.email AS Email,
                c.name AS ClassName,
                f.name AS FacultyName,
                r.registration_type AS RegistrationType,
                r.status AS Status,
                r.cancel_reason AS CancelReason,
                r.cancel_evidence_urls::text AS CancelEvidenceUrlsJson,
                r.cancel_reviewer_note AS CancelReviewerNote,
                r.registered_at AS RegisteredAt
            FROM activity_registrations r
            INNER JOIN users u ON u.id = r.user_id
            LEFT JOIN classes c ON c.id = u.class_id
            LEFT JOIN faculties f ON f.id = u.faculty_id
            WHERE r.activity_id = @ActivityId
            ORDER BY r.registered_at ASC, r.id ASC;
            """;

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var rows = await conn.QueryAsync<RegistrationRow>(
            new CommandDefinition(sql, new { ActivityId = activityId }, cancellationToken: cancellationToken));

        return rows.Select(MapRow).ToList();
    }

    public Task<bool> HasAbsentWarningAsync(Guid activityId, Guid userId, CancellationToken cancellationToken = default)
        => _dbContext.SocialWorkLedgers.AnyAsync(
            l => l.ActivityId == activityId &&
                 l.UserId == userId &&
                 l.EntryType == "ABSENT_WARNING" &&
                 !l.IsRevoked,
            cancellationToken);

    public async Task<int> RevokeAbsentWarningsAsync(Guid activityId, Guid userId, CancellationToken cancellationToken = default)
    {
        var entries = await _dbContext.SocialWorkLedgers
            .Where(l => l.ActivityId == activityId &&
                        l.UserId == userId &&
                        l.EntryType == "ABSENT_WARNING" &&
                        !l.IsRevoked)
            .ToListAsync(cancellationToken);

        foreach (var entry in entries)
        {
            entry.IsRevoked = true;
        }

        return entries.Count;
    }

    public async Task<IReadOnlyList<ActivityWhitelist>> GetWhitelistsAsync(Guid activityId, CancellationToken cancellationToken = default)
        => await _dbContext.ActivityWhitelists
            .AsNoTracking()
            .Where(w => w.ActivityId == activityId)
            .ToListAsync(cancellationToken);

    public async Task ReplaceWhitelistsAsync(
        Guid activityId,
        IReadOnlyList<ActivityWhitelist> newRules,
        CancellationToken cancellationToken = default)
    {
        var existing = await _dbContext.ActivityWhitelists
            .Where(w => w.ActivityId == activityId)
            .ToListAsync(cancellationToken);

        if (existing.Count > 0)
        {
            _dbContext.ActivityWhitelists.RemoveRange(existing);
        }

        if (newRules.Count > 0)
        {
            await _dbContext.ActivityWhitelists.AddRangeAsync(newRules, cancellationToken);
        }
    }

    public async Task<IReadOnlyList<UserRegistrationContext>> GetActiveStudentsAsync(CancellationToken cancellationToken = default)
    {
        var users = await _dbContext.Users
            .AsNoTracking()
            .Include(u => u.Faculty)
            .Include(u => u.ClassRoom)
            .Include(u => u.Cohort)
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
            .Where(u => !u.IsDeleted &&
                        !u.IsLocked &&
                        u.UserRoles.Any(ur => ur.Role.Code == "STUDENT"))
            .ToListAsync(cancellationToken);

        return users.Select(u => new UserRegistrationContext(
            u.Id,
            u.StudentCode,
            u.Email,
            u.FacultyId,
            u.Faculty?.Code,
            u.ClassId,
            u.ClassRoom?.Code,
            u.CohortId,
            u.Cohort?.Code,
            u.UserRoles.Where(ur => ur.Role is not null).Select(ur => ur.Role.Code).ToHashSet(StringComparer.OrdinalIgnoreCase)))
            .ToList();
    }

    public async Task<IReadOnlyList<Activity>> GetUpcomingMandatoryActivitiesAsync(DateTimeOffset utcNow, CancellationToken cancellationToken = default)
    {
        return await _dbContext.Activities
            .Where(a => a.IsMandatory &&
                        !a.IsArchived &&
                        a.EndTime > utcNow &&
                        (a.Status == "UPCOMING" || a.Status == "REGISTRATION_OPEN" || a.Status == "REGISTRATION_CLOSED"))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<ActivityRegistration>> GetOverlappingNonMandatoryRegistrationsAsync(
        Guid userId,
        Guid excludeActivityId,
        DateTimeOffset startTime,
        DateTimeOffset endTime,
        CancellationToken cancellationToken = default)
    {
        return await _dbContext.ActivityRegistrations
            .Include(r => r.Activity)
            .Where(r => r.UserId == userId &&
                        r.ActivityId != excludeActivityId &&
                        !r.Activity.IsMandatory &&
                        r.RegistrationType != "MANDATORY" &&
                        (r.Status == "REGISTERED" || r.Status == "WAITLISTED") &&
                        r.Activity.Status != "CANCELLED" &&
                        r.Activity.StartTime < endTime &&
                        r.Activity.EndTime > startTime)
            .ToListAsync(cancellationToken);
    }

    private sealed class RegistrationRow
    {
        public Guid Id { get; init; }
        public Guid ActivityId { get; init; }
        public Guid UserId { get; init; }
        public string? StudentCode { get; init; }
        public string FullName { get; init; } = string.Empty;
        public string Email { get; init; } = string.Empty;
        public string? ClassName { get; init; }
        public string? FacultyName { get; init; }
        public string RegistrationType { get; init; } = string.Empty;
        public string Status { get; init; } = string.Empty;
        public string? CancelReason { get; init; }
        public string? CancelEvidenceUrlsJson { get; init; }
        public string? CancelReviewerNote { get; init; }
        public DateTime RegisteredAt { get; init; }
    }

    private static RegistrationListItemDto MapRow(RegistrationRow row)
    {
        IReadOnlyList<string> urls = [];
        if (!string.IsNullOrWhiteSpace(row.CancelEvidenceUrlsJson))
        {
            try
            {
                urls = JsonSerializer.Deserialize<List<string>>(row.CancelEvidenceUrlsJson) ?? [];
            }
            catch
            {
                urls = [];
            }
        }

        return new RegistrationListItemDto(
            row.Id,
            row.ActivityId,
            row.UserId,
            row.StudentCode,
            row.FullName,
            row.Email,
            row.ClassName,
            row.FacultyName,
            row.RegistrationType,
            row.Status,
            row.CancelReason,
            urls,
            row.CancelReviewerNote,
            new DateTimeOffset(DateTime.SpecifyKind(row.RegisteredAt, DateTimeKind.Utc)));
    }
}
