using System.Text;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Activities.DTOs;
using CongNgheWeb.Domain.Entities;
using Dapper;
using Microsoft.EntityFrameworkCore;

namespace CongNgheWeb.Infrastructure.Persistence;

public sealed class ActivityRepository : IActivityRepository
{
    private readonly AppDbContext _dbContext;
    private readonly IDbConnectionFactory _connectionFactory;

    public ActivityRepository(AppDbContext dbContext, IDbConnectionFactory connectionFactory)
    {
        _dbContext = dbContext;
        _connectionFactory = connectionFactory;
    }

    public async Task<PagedResult<ActivitySummaryDto>> GetActivitiesAsync(
        ActivityQueryParams query,
        bool isArchived,
        bool includeUnpublished,
        Guid? currentUserId,
        IReadOnlySet<Guid> facultyScopes,
        bool isSchoolWideAdmin,
        CancellationToken cancellationToken = default)
    {
        var whereClauses = new List<string> { "a.is_archived = @IsArchived" };
        var parameters = new DynamicParameters();
        parameters.Add("IsArchived", isArchived);
        parameters.Add("Offset", (query.Page - 1) * query.PageSize);
        parameters.Add("PageSize", query.PageSize);

        if (!includeUnpublished)
        {
            whereClauses.Add("a.status NOT IN ('DRAFT', 'PENDING', 'REJECTED')");
        }
        else if (!isSchoolWideAdmin)
        {
            var scopeIds = facultyScopes.ToArray();
            parameters.Add("CurrentUserId", currentUserId);
            parameters.Add("FacultyScopes", scopeIds);
            whereClauses.Add(
                "(a.status NOT IN ('DRAFT', 'PENDING', 'REJECTED') OR a.created_by = @CurrentUserId OR (a.faculty_id IS NOT NULL AND a.faculty_id = ANY(@FacultyScopes)))");
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            parameters.Add("Search", $"%{query.Search.Trim()}%");
            whereClauses.Add("(a.title ILIKE @Search OR a.location_name ILIKE @Search OR COALESCE(a.organizer_unit_name, '') ILIKE @Search)");
        }

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            parameters.Add("Status", query.Status.Trim().ToUpperInvariant());
            whereClauses.Add("a.status = @Status");
        }

        if (query.FacultyId.HasValue)
        {
            parameters.Add("FacultyId", query.FacultyId.Value);
            whereClauses.Add("a.faculty_id = @FacultyId");
        }

        if (query.SemesterId.HasValue)
        {
            parameters.Add("SemesterId", query.SemesterId.Value);
            whereClauses.Add("a.semester_id = @SemesterId");
        }

        if (query.IsMandatory.HasValue)
        {
            parameters.Add("IsMandatory", query.IsMandatory.Value);
            whereClauses.Add("a.is_mandatory = @IsMandatory");
        }

        var whereSql = $"WHERE {string.Join(" AND ", whereClauses)}";

        var sortCol = query.SortBy?.ToLowerInvariant() switch
        {
            "title" => "a.title",
            "starttime" or "start_time" => "a.start_time",
            "socialworkdays" or "social_work_days" => "a.social_work_days",
            "status" => "a.status",
            "archivedat" or "archived_at" => "a.archived_at",
            _ => isArchived ? "a.archived_at" : "a.created_at"
        };
        var sortDir = string.Equals(query.SortOrder, "asc", StringComparison.OrdinalIgnoreCase) ? "ASC" : "DESC";

        var countSql = $"SELECT COUNT(*) FROM activities a {whereSql};";
        var itemsSql = new StringBuilder()
            .AppendLine("SELECT")
            .AppendLine("    a.id AS Id,")
            .AppendLine("    a.title AS Title,")
            .AppendLine("    a.description AS Description,")
            .AppendLine("    a.cover_image_url AS CoverImageUrl,")
            .AppendLine("    a.faculty_id AS FacultyId,")
            .AppendLine("    f.name AS FacultyName,")
            .AppendLine("    a.organizer_unit_name AS OrganizerUnitName,")
            .AppendLine("    a.semester_id AS SemesterId,")
            .AppendLine("    s.name AS SemesterName,")
            .AppendLine("    a.category_id AS CategoryId,")
            .AppendLine("    c.name AS CategoryName,")
            .AppendLine("    a.location_name AS LocationName,")
            .AppendLine("    a.latitude AS Latitude,")
            .AppendLine("    a.longitude AS Longitude,")
            .AppendLine("    a.geofence_radius_meters AS GeofenceRadiusMeters,")
            .AppendLine("    a.start_time AS StartTime,")
            .AppendLine("    a.end_time AS EndTime,")
            .AppendLine("    a.registration_open_at AS RegistrationOpenAt,")
            .AppendLine("    a.registration_close_at AS RegistrationCloseAt,")
            .AppendLine("    a.max_participants AS MaxParticipants,")
            .AppendLine("    COALESCE((SELECT COUNT(*) FROM activity_registrations r WHERE r.activity_id = a.id AND r.status = 'REGISTERED' AND r.registration_type <> 'WHITELIST_SEPARATE'), 0)::int AS RegisteredCount,")
            .AppendLine("    COALESCE((SELECT COUNT(*) FROM activity_registrations r WHERE r.activity_id = a.id AND r.status = 'WAITLISTED'), 0)::int AS WaitlistedCount,")
            .AppendLine("    a.social_work_days AS SocialWorkDays,")
            .AppendLine("    a.is_mandatory AS IsMandatory,")
            .AppendLine("    a.status AS Status,")
            .AppendLine("    a.is_archived AS IsArchived,")
            .AppendLine("    a.archived_at AS ArchivedAt,")
            .AppendLine("    a.created_by AS CreatedBy,")
            .AppendLine("    a.created_at AS CreatedAt")
            .AppendLine("FROM activities a")
            .AppendLine("LEFT JOIN faculties f ON f.id = a.faculty_id")
            .AppendLine("LEFT JOIN semesters s ON s.id = a.semester_id")
            .AppendLine("LEFT JOIN activity_categories c ON c.id = a.category_id")
            .AppendLine(whereSql)
            .AppendLine($"ORDER BY {sortCol} {sortDir}, a.id ASC")
            .AppendLine("OFFSET @Offset LIMIT @PageSize;")
            .ToString();

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var total = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken));
        var rows = await conn.QueryAsync<ActivitySummaryRow>(
            new CommandDefinition(itemsSql, parameters, cancellationToken: cancellationToken));

        var items = rows.Select(r => new ActivitySummaryDto(
            r.Id,
            r.Title,
            r.Description,
            r.CoverImageUrl,
            r.FacultyId,
            r.FacultyName,
            r.OrganizerUnitName,
            r.SemesterId,
            r.SemesterName,
            r.CategoryId,
            r.CategoryName,
            r.LocationName,
            r.Latitude,
            r.Longitude,
            r.GeofenceRadiusMeters,
            ToUtcOffset(r.StartTime),
            ToUtcOffset(r.EndTime),
            ToUtcOffset(r.RegistrationOpenAt),
            ToUtcOffset(r.RegistrationCloseAt),
            r.MaxParticipants,
            r.RegisteredCount,
            r.WaitlistedCount,
            r.SocialWorkDays,
            r.IsMandatory,
            r.Status,
            r.IsArchived,
            ToUtcOffset(r.ArchivedAt),
            r.CreatedBy,
            ToUtcOffset(r.CreatedAt))).ToList();

        return new PagedResult<ActivitySummaryDto>(items, query.Page, query.PageSize, total);
    }

    private static DateTimeOffset ToUtcOffset(DateTime dt)
        => new(DateTime.SpecifyKind(dt, DateTimeKind.Utc));

    private static DateTimeOffset? ToUtcOffset(DateTime? dt)
        => dt.HasValue ? new DateTimeOffset(DateTime.SpecifyKind(dt.Value, DateTimeKind.Utc)) : null;

    private sealed class ActivitySummaryRow
    {
        public Guid Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? CoverImageUrl { get; set; }
        public Guid? FacultyId { get; set; }
        public string? FacultyName { get; set; }
        public string? OrganizerUnitName { get; set; }
        public Guid SemesterId { get; set; }
        public string? SemesterName { get; set; }
        public Guid CategoryId { get; set; }
        public string? CategoryName { get; set; }
        public string LocationName { get; set; } = string.Empty;
        public double Latitude { get; set; }
        public double Longitude { get; set; }
        public int GeofenceRadiusMeters { get; set; }
        public DateTime StartTime { get; set; }
        public DateTime EndTime { get; set; }
        public DateTime? RegistrationOpenAt { get; set; }
        public DateTime? RegistrationCloseAt { get; set; }
        public int MaxParticipants { get; set; }
        public int RegisteredCount { get; set; }
        public int WaitlistedCount { get; set; }
        public decimal SocialWorkDays { get; set; }
        public bool IsMandatory { get; set; }
        public string Status { get; set; } = string.Empty;
        public bool IsArchived { get; set; }
        public DateTime? ArchivedAt { get; set; }
        public Guid CreatedBy { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public Task<Activity?> GetByIdWithDetailsAsync(Guid id, CancellationToken cancellationToken = default)
        => _dbContext.Activities
            .Include(a => a.Faculty)
            .Include(a => a.Semester)
            .Include(a => a.Category)
            .Include(a => a.Whitelists)
            .FirstOrDefaultAsync(a => a.Id == id, cancellationToken);

    public Task<int> GetActiveRegisteredCountAsync(Guid activityId, CancellationToken cancellationToken = default)
        => _dbContext.ActivityRegistrations.CountAsync(
            r => r.ActivityId == activityId &&
                 r.Status == "REGISTERED" &&
                 r.RegistrationType != "WHITELIST_SEPARATE",
            cancellationToken);

    public Task<int> GetWaitlistedCountAsync(Guid activityId, CancellationToken cancellationToken = default)
        => _dbContext.ActivityRegistrations.CountAsync(
            r => r.ActivityId == activityId && r.Status == "WAITLISTED",
            cancellationToken);

    public async Task<IReadOnlyList<ActivityRegistration>> GetRegistrationsToCancelAsync(
        Guid activityId,
        CancellationToken cancellationToken = default)
    {
        return await _dbContext.ActivityRegistrations
            .Where(r => r.ActivityId == activityId &&
                        (r.Status == "REGISTERED" || r.Status == "WAITLISTED" || r.Status == "CANCEL_PENDING"))
            .ToListAsync(cancellationToken);
    }

    public Task<bool> FacultyExistsAsync(Guid facultyId, CancellationToken cancellationToken = default)
        => _dbContext.Faculties.AnyAsync(f => f.Id == facultyId, cancellationToken);

    public Task<bool> SemesterExistsAsync(Guid semesterId, CancellationToken cancellationToken = default)
        => _dbContext.Semesters.AnyAsync(s => s.Id == semesterId, cancellationToken);

    public Task<bool> CategoryExistsAsync(Guid categoryId, CancellationToken cancellationToken = default)
        => _dbContext.ActivityCategories.AnyAsync(c => c.Id == categoryId, cancellationToken);

    public async Task<IReadOnlyList<Activity>> GetActivitiesForLifecycleAsync(CancellationToken cancellationToken = default)
    {
        return await _dbContext.Activities
            .Where(a => !a.IsArchived &&
                        (a.Status == "UPCOMING" ||
                         a.Status == "REGISTRATION_OPEN" ||
                         a.Status == "REGISTRATION_CLOSED" ||
                         a.Status == "IN_PROGRESS" ||
                         a.Status == "ENDED"))
            .ToListAsync(cancellationToken);
    }

    public void ReplaceWhitelists(Activity activity, IEnumerable<ActivityWhitelist> newWhitelists)
    {
        if (activity.Whitelists.Count > 0)
        {
            _dbContext.ActivityWhitelists.RemoveRange(activity.Whitelists);
            activity.Whitelists.Clear();
        }

        foreach (var rule in newWhitelists)
        {
            activity.Whitelists.Add(rule);
            _dbContext.ActivityWhitelists.Add(rule);
        }
    }
}
