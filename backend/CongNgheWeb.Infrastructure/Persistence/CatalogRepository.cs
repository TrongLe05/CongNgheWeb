using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Catalogs.DTOs;
using CongNgheWeb.Domain.Entities;
using Dapper;
using Microsoft.EntityFrameworkCore;

namespace CongNgheWeb.Infrastructure.Persistence;

public sealed class CatalogRepository : ICatalogRepository
{
    private readonly AppDbContext _dbContext;
    private readonly IDbConnectionFactory _connectionFactory;

    public CatalogRepository(AppDbContext dbContext, IDbConnectionFactory connectionFactory)
    {
        _dbContext = dbContext;
        _connectionFactory = connectionFactory;
    }

    // ==================== FACULTIES ====================

    public async Task<PagedResult<FacultyDto>> GetFacultiesAsync(CatalogQueryParams query, CancellationToken cancellationToken = default)
    {
        var sortCol = query.SortBy?.ToLowerInvariant() switch
        {
            "name" => "name",
            "isactive" or "is_active" => "is_active",
            _ => "code"
        };
        var sortDir = IsDesc(query.SortOrder) ? "DESC" : "ASC";
        var where = string.IsNullOrWhiteSpace(query.Search)
            ? string.Empty
            : "WHERE code ILIKE @Search OR name ILIKE @Search";

        var parameters = new
        {
            Search = ToSearchPattern(query.Search),
            Offset = (query.Page - 1) * query.PageSize,
            query.PageSize
        };

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var total = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition($"SELECT COUNT(*) FROM faculties {where};", parameters, cancellationToken: cancellationToken));
        var items = (await conn.QueryAsync<FacultyDto>(
            new CommandDefinition(
                $"SELECT id AS Id, code AS Code, name AS Name, is_active AS IsActive FROM faculties {where} ORDER BY {sortCol} {sortDir}, id ASC OFFSET @Offset LIMIT @PageSize;",
                parameters,
                cancellationToken: cancellationToken))).ToList();

        return new PagedResult<FacultyDto>(items, query.Page, query.PageSize, total);
    }

    public Task<Faculty?> GetFacultyByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => _dbContext.Faculties.FirstOrDefaultAsync(f => f.Id == id, cancellationToken);

    public Task<bool> FacultyCodeExistsAsync(string code, Guid? excludeId = null, CancellationToken cancellationToken = default)
    {
        var lowered = code.ToLowerInvariant();
        return _dbContext.Faculties.AnyAsync(
            f => f.Code.ToLower() == lowered && (!excludeId.HasValue || f.Id != excludeId.Value),
            cancellationToken);
    }

    public async Task<bool> FacultyHasReferencesAsync(Guid id, CancellationToken cancellationToken = default)
    {
        if (await _dbContext.Classes.AnyAsync(c => c.FacultyId == id, cancellationToken)) return true;
        if (await _dbContext.Users.AnyAsync(u => u.FacultyId == id && !u.IsDeleted, cancellationToken)) return true;
        if (await _dbContext.Activities.AnyAsync(a => a.FacultyId == id, cancellationToken)) return true;
        if (await _dbContext.UserRoles.AnyAsync(ur => ur.FacultyId == id, cancellationToken)) return true;
        return false;
    }

    // ==================== COHORTS ====================

    public async Task<PagedResult<CohortDto>> GetCohortsAsync(CatalogQueryParams query, CancellationToken cancellationToken = default)
    {
        var sortCol = query.SortBy?.ToLowerInvariant() switch
        {
            "name" => "name",
            "admissionyear" or "admission_year" => "admission_year",
            _ => "code"
        };
        var sortDir = IsDesc(query.SortOrder) ? "DESC" : "ASC";
        var where = string.IsNullOrWhiteSpace(query.Search)
            ? string.Empty
            : "WHERE code ILIKE @Search OR name ILIKE @Search OR CAST(admission_year AS TEXT) ILIKE @Search";

        var parameters = new
        {
            Search = ToSearchPattern(query.Search),
            Offset = (query.Page - 1) * query.PageSize,
            query.PageSize
        };

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var total = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition($"SELECT COUNT(*) FROM cohorts {where};", parameters, cancellationToken: cancellationToken));
        var items = (await conn.QueryAsync<CohortDto>(
            new CommandDefinition(
                $"SELECT id AS Id, code AS Code, name AS Name, admission_year AS AdmissionYear FROM cohorts {where} ORDER BY {sortCol} {sortDir}, id ASC OFFSET @Offset LIMIT @PageSize;",
                parameters,
                cancellationToken: cancellationToken))).ToList();

        return new PagedResult<CohortDto>(items, query.Page, query.PageSize, total);
    }

    public Task<Cohort?> GetCohortByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => _dbContext.Cohorts.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

    public Task<bool> CohortCodeExistsAsync(string code, Guid? excludeId = null, CancellationToken cancellationToken = default)
    {
        var lowered = code.ToLowerInvariant();
        return _dbContext.Cohorts.AnyAsync(
            c => c.Code.ToLower() == lowered && (!excludeId.HasValue || c.Id != excludeId.Value),
            cancellationToken);
    }

    public async Task<bool> CohortHasReferencesAsync(Guid id, CancellationToken cancellationToken = default)
    {
        if (await _dbContext.Classes.AnyAsync(c => c.CohortId == id, cancellationToken)) return true;
        if (await _dbContext.Users.AnyAsync(u => u.CohortId == id && !u.IsDeleted, cancellationToken)) return true;
        return false;
    }

    // ==================== CLASSES ====================

    public async Task<PagedResult<ClassRoomDto>> GetClassesAsync(ClassQueryParams query, CancellationToken cancellationToken = default)
    {
        var sortCol = query.SortBy?.ToLowerInvariant() switch
        {
            "name" => "c.name",
            "faculty" or "facultyname" => "f.name",
            "cohort" or "cohortname" => "co.name",
            _ => "c.code"
        };
        var sortDir = IsDesc(query.SortOrder) ? "DESC" : "ASC";

        var conditions = new List<string>();
        if (query.FacultyId.HasValue) conditions.Add("c.faculty_id = @FacultyId");
        if (query.CohortId.HasValue) conditions.Add("c.cohort_id = @CohortId");
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            conditions.Add("(c.code ILIKE @Search OR c.name ILIKE @Search OR f.name ILIKE @Search OR co.code ILIKE @Search)");
        }

        var where = conditions.Count > 0 ? $"WHERE {string.Join(" AND ", conditions)}" : string.Empty;

        var parameters = new
        {
            query.FacultyId,
            query.CohortId,
            Search = ToSearchPattern(query.Search),
            Offset = (query.Page - 1) * query.PageSize,
            query.PageSize
        };

        var fromJoin = """
            FROM classes c
            INNER JOIN faculties f ON f.id = c.faculty_id
            INNER JOIN cohorts co ON co.id = c.cohort_id
            """;

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var total = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition($"SELECT COUNT(*) {fromJoin} {where};", parameters, cancellationToken: cancellationToken));
        var items = (await conn.QueryAsync<ClassRoomDto>(
            new CommandDefinition($"""
                SELECT
                    c.id AS Id,
                    c.code AS Code,
                    c.name AS Name,
                    c.faculty_id AS FacultyId,
                    f.code AS FacultyCode,
                    f.name AS FacultyName,
                    c.cohort_id AS CohortId,
                    co.code AS CohortCode,
                    co.name AS CohortName
                {fromJoin}
                {where}
                ORDER BY {sortCol} {sortDir}, c.id ASC
                OFFSET @Offset LIMIT @PageSize;
                """,
                parameters,
                cancellationToken: cancellationToken))).ToList();

        return new PagedResult<ClassRoomDto>(items, query.Page, query.PageSize, total);
    }

    public Task<ClassRoom?> GetClassByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => _dbContext.Classes.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

    public Task<ClassRoomDto?> GetClassDtoByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return _dbContext.Classes
            .AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => new ClassRoomDto(
                c.Id, c.Code, c.Name,
                c.FacultyId, c.Faculty.Code, c.Faculty.Name,
                c.CohortId, c.Cohort.Code, c.Cohort.Name))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public Task<bool> ClassCodeExistsAsync(string code, Guid? excludeId = null, CancellationToken cancellationToken = default)
    {
        var lowered = code.ToLowerInvariant();
        return _dbContext.Classes.AnyAsync(
            c => c.Code.ToLower() == lowered && (!excludeId.HasValue || c.Id != excludeId.Value),
            cancellationToken);
    }

    public Task<bool> ClassHasReferencesAsync(Guid id, CancellationToken cancellationToken = default)
        => _dbContext.Users.AnyAsync(u => u.ClassId == id && !u.IsDeleted, cancellationToken);

    // ==================== SEMESTERS ====================

    public async Task<PagedResult<SemesterDto>> GetSemestersAsync(CatalogQueryParams query, CancellationToken cancellationToken = default)
    {
        var sortCol = query.SortBy?.ToLowerInvariant() switch
        {
            "name" => "name",
            "academicyear" or "academic_year" => "academic_year",
            "enddate" or "end_date" => "end_date",
            "iscurrent" or "is_current" => "is_current",
            _ => "start_date"
        };
        var sortDir = IsDesc(query.SortOrder) ? "DESC" : "ASC";
        var where = string.IsNullOrWhiteSpace(query.Search)
            ? string.Empty
            : "WHERE name ILIKE @Search OR academic_year ILIKE @Search";

        var parameters = new
        {
            Search = ToSearchPattern(query.Search),
            Offset = (query.Page - 1) * query.PageSize,
            query.PageSize
        };

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var total = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition($"SELECT COUNT(*) FROM semesters {where};", parameters, cancellationToken: cancellationToken));
        var rows = (await conn.QueryAsync<SemesterRow>(
            new CommandDefinition(
                $"SELECT id AS Id, name AS Name, academic_year AS AcademicYear, start_date::timestamp AS StartDate, end_date::timestamp AS EndDate, is_current AS IsCurrent FROM semesters {where} ORDER BY {sortCol} {sortDir}, id ASC OFFSET @Offset LIMIT @PageSize;",
                parameters,
                cancellationToken: cancellationToken))).ToList();

        var items = rows
            .Select(r => new SemesterDto(
                r.Id,
                r.Name,
                r.AcademicYear,
                DateOnly.FromDateTime(r.StartDate),
                DateOnly.FromDateTime(r.EndDate),
                r.IsCurrent))
            .ToList();

        return new PagedResult<SemesterDto>(items, query.Page, query.PageSize, total);
    }

    public Task<Semester?> GetSemesterByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => _dbContext.Semesters.FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

    public Task<bool> SemesterHasReferencesAsync(Guid id, CancellationToken cancellationToken = default)
        => _dbContext.Activities.AnyAsync(a => a.SemesterId == id, cancellationToken);

    public async Task ClearCurrentSemesterFlagAsync(Guid? excludeSemesterId = null, CancellationToken cancellationToken = default)
    {
        var currentSemesters = await _dbContext.Semesters
            .Where(s => s.IsCurrent && (!excludeSemesterId.HasValue || s.Id != excludeSemesterId.Value))
            .ToListAsync(cancellationToken);

        foreach (var sem in currentSemesters)
        {
            sem.IsCurrent = false;
        }
    }

    // ==================== ACTIVITY CATEGORIES ====================

    public async Task<PagedResult<ActivityCategoryDto>> GetActivityCategoriesAsync(CatalogQueryParams query, CancellationToken cancellationToken = default)
    {
        var sortCol = query.SortBy?.ToLowerInvariant() switch
        {
            "description" => "description",
            _ => "name"
        };
        var sortDir = IsDesc(query.SortOrder) ? "DESC" : "ASC";
        var where = string.IsNullOrWhiteSpace(query.Search)
            ? string.Empty
            : "WHERE name ILIKE @Search OR COALESCE(description, '') ILIKE @Search";

        var parameters = new
        {
            Search = ToSearchPattern(query.Search),
            Offset = (query.Page - 1) * query.PageSize,
            query.PageSize
        };

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var total = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition($"SELECT COUNT(*) FROM activity_categories {where};", parameters, cancellationToken: cancellationToken));
        var items = (await conn.QueryAsync<ActivityCategoryDto>(
            new CommandDefinition(
                $"SELECT id AS Id, name AS Name, description AS Description FROM activity_categories {where} ORDER BY {sortCol} {sortDir}, id ASC OFFSET @Offset LIMIT @PageSize;",
                parameters,
                cancellationToken: cancellationToken))).ToList();

        return new PagedResult<ActivityCategoryDto>(items, query.Page, query.PageSize, total);
    }

    public Task<ActivityCategory?> GetActivityCategoryByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => _dbContext.ActivityCategories.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

    public Task<bool> ActivityCategoryNameExistsAsync(string name, Guid? excludeId = null, CancellationToken cancellationToken = default)
    {
        var lowered = name.ToLowerInvariant();
        return _dbContext.ActivityCategories.AnyAsync(
            c => c.Name.ToLower() == lowered && (!excludeId.HasValue || c.Id != excludeId.Value),
            cancellationToken);
    }

    public Task<bool> ActivityCategoryHasReferencesAsync(Guid id, CancellationToken cancellationToken = default)
        => _dbContext.Activities.AnyAsync(a => a.CategoryId == id, cancellationToken);

    private static bool IsDesc(string? sortOrder)
        => string.Equals(sortOrder, "desc", StringComparison.OrdinalIgnoreCase);

    private static string? ToSearchPattern(string? search)
        => string.IsNullOrWhiteSpace(search) ? null : $"%{search.Trim()}%";

    private sealed class SemesterRow
    {
        public Guid Id { get; init; }
        public string Name { get; init; } = string.Empty;
        public string AcademicYear { get; init; } = string.Empty;
        public DateTime StartDate { get; init; }
        public DateTime EndDate { get; init; }
        public bool IsCurrent { get; init; }
    }
}
