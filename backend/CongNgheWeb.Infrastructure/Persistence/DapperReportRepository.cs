using System.Data;
using System.Text;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Reports.DTOs;
using Dapper;

namespace CongNgheWeb.Infrastructure.Persistence;

public sealed class DapperReportRepository : IReportRepository
{
    private const decimal TargetSocialWorkDays = 8.0m;
    private readonly IDbConnectionFactory _connectionFactory;

    public DapperReportRepository(IDbConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    public async Task<DashboardReportDto> GetDashboardAsync(
        Guid? semesterId,
        ReportScope scope,
        CancellationToken cancellationToken = default)
    {
        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var parameters = new DynamicParameters();
        parameters.Add("SemesterId", semesterId);
        parameters.Add("TargetDays", TargetSocialWorkDays);

        var activityWhere = new StringBuilder("WHERE a.status NOT IN ('DRAFT', 'PENDING', 'REJECTED', 'CANCELLED')");
        if (semesterId.HasValue)
        {
            activityWhere.Append(" AND a.semester_id = @SemesterId");
        }

        var studentWhere = new StringBuilder(@"
            WHERE u.is_deleted = FALSE
              AND EXISTS (
                  SELECT 1 FROM user_roles ur
                  INNER JOIN roles r ON r.id = ur.role_id
                  WHERE ur.user_id = u.id AND r.code = 'STUDENT'
              )");

        if (scope.CreatedByOnly.HasValue)
        {
            parameters.Add("CreatedByOnly", scope.CreatedByOnly.Value);
            activityWhere.Append(" AND a.created_by = @CreatedByOnly");
            studentWhere.Append(@"
              AND EXISTS (
                  SELECT 1 FROM activity_registrations ar_ext
                  INNER JOIN activities a_ext ON a_ext.id = ar_ext.activity_id
                  WHERE ar_ext.user_id = u.id AND a_ext.created_by = @CreatedByOnly
              )");
        }
        else if (!scope.IsSchoolWide)
        {
            if (scope.AllowedFacultyIds.Count > 0)
            {
                var facultyArray = scope.AllowedFacultyIds.ToArray();
                parameters.Add("AllowedFacultyIds", facultyArray);
                activityWhere.Append(" AND a.faculty_id = ANY(@AllowedFacultyIds)");
                studentWhere.Append(" AND u.faculty_id = ANY(@AllowedFacultyIds)");
            }
            else
            {
                activityWhere.Append(" AND 1 = 0");
                studentWhere.Append(" AND 1 = 0");
            }
        }

        var studentStatsSql = $@"
            WITH student_totals AS (
                SELECT
                    u.id,
                    COALESCE(SUM(CASE
                        WHEN l.entry_type IN ('ACTIVITY_COMPLETED', 'APPEAL_APPROVED') AND l.is_revoked = FALSE
                        THEN l.days_awarded ELSE 0 END), 0) AS cumulative_days
                FROM users u
                LEFT JOIN social_work_ledger l ON l.user_id = u.id
                {studentWhere}
                GROUP BY u.id
            )
            SELECT
                COUNT(*)::int AS TotalStudents,
                COALESCE(SUM(CASE WHEN cumulative_days >= @TargetDays THEN 1 ELSE 0 END), 0)::int AS StudentsMetTargetCount,
                COALESCE(SUM(CASE WHEN cumulative_days < @TargetDays THEN 1 ELSE 0 END), 0)::int AS StudentsBelowTargetCount
            FROM student_totals;";

        var studentStats = await conn.QuerySingleAsync<(int TotalStudents, int StudentsMetTargetCount, int StudentsBelowTargetCount)>(
            new CommandDefinition(studentStatsSql, parameters, cancellationToken: cancellationToken));

        var activityStatsSql = $@"
            SELECT
                COUNT(DISTINCT a.id)::int AS TotalActivities,
                COALESCE(
                    ROUND(
                        100.0 * COUNT(CASE WHEN ar.status = 'COMPLETED' THEN 1 END)
                        / NULLIF(COUNT(CASE WHEN ar.status IN ('REGISTERED', 'COMPLETED', 'ABSENT') THEN 1 END), 0),
                        1
                    ),
                    0
                )::numeric(5,1) AS AverageAttendanceRatePercent
            FROM activities a
            LEFT JOIN activity_registrations ar ON ar.activity_id = a.id
            {activityWhere};";

        var activityStats = await conn.QuerySingleAsync<(int TotalActivities, decimal AverageAttendanceRatePercent)>(
            new CommandDefinition(activityStatsSql, parameters, cancellationToken: cancellationToken));

        var monthlySql = $@"
            SELECT
                TO_CHAR(a.start_time AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS Month,
                COUNT(DISTINCT a.id)::int AS ActivityCount,
                COUNT(CASE WHEN ar.status IN ('REGISTERED', 'COMPLETED') THEN 1 END)::int AS ParticipantCount
            FROM activities a
            LEFT JOIN activity_registrations ar ON ar.activity_id = a.id
            {activityWhere}
            GROUP BY TO_CHAR(a.start_time AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM')
            ORDER BY Month ASC;";

        var monthly = (await conn.QueryAsync<MonthlyActivityPointDto>(
            new CommandDefinition(monthlySql, parameters, cancellationToken: cancellationToken))).ToList();

        return new DashboardReportDto(
            studentStats.TotalStudents,
            activityStats.TotalActivities,
            activityStats.AverageAttendanceRatePercent,
            studentStats.StudentsMetTargetCount,
            studentStats.StudentsBelowTargetCount,
            monthly);
    }

    public async Task<(IReadOnlyList<SocialWorkStudentRowDto> Items, int TotalCount)> GetPagedSocialWorkAsync(
        SocialWorkReportQuery query,
        ReportScope scope,
        CancellationToken cancellationToken = default)
    {
        var (cteSql, outerWhere, orderBy, parameters) = BuildSocialWorkSql(query, scope);
        parameters.Add("Limit", query.PageSize);
        parameters.Add("Offset", (query.Page - 1) * query.PageSize);

        var countSql = $"{cteSql} SELECT COUNT(*)::int FROM student_summary {outerWhere};";
        var dataSql = $@"
            {cteSql}
            SELECT
                user_id AS UserId,
                student_code AS StudentCode,
                full_name AS FullName,
                class_name AS ClassName,
                faculty_name AS FacultyName,
                semester_days AS SemesterDays,
                cumulative_total_days AS CumulativeTotalDays,
                @TargetDays AS TargetDays,
                (cumulative_total_days >= @TargetDays) AS IsCompleted,
                absent_warning_count AS AbsentWarningCount
            FROM student_summary
            {outerWhere}
            ORDER BY {orderBy}
            LIMIT @Limit OFFSET @Offset;";

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var totalCount = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken));
        var items = (await conn.QueryAsync<SocialWorkStudentRowDto>(
            new CommandDefinition(dataSql, parameters, cancellationToken: cancellationToken))).ToList();

        return (items, totalCount);
    }

    public async Task<IReadOnlyList<SocialWorkStudentRowDto>> GetAllSocialWorkRowsAsync(
        SocialWorkReportQuery query,
        ReportScope scope,
        CancellationToken cancellationToken = default)
    {
        var (cteSql, outerWhere, orderBy, parameters) = BuildSocialWorkSql(query, scope);

        var dataSql = $@"
            {cteSql}
            SELECT
                user_id AS UserId,
                student_code AS StudentCode,
                full_name AS FullName,
                class_name AS ClassName,
                faculty_name AS FacultyName,
                semester_days AS SemesterDays,
                cumulative_total_days AS CumulativeTotalDays,
                @TargetDays AS TargetDays,
                (cumulative_total_days >= @TargetDays) AS IsCompleted,
                absent_warning_count AS AbsentWarningCount
            FROM student_summary
            {outerWhere}
            ORDER BY {orderBy};";

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        return (await conn.QueryAsync<SocialWorkStudentRowDto>(
            new CommandDefinition(dataSql, parameters, cancellationToken: cancellationToken))).ToList();
    }

    private static (string CteSql, string OuterWhere, string OrderBy, DynamicParameters Parameters) BuildSocialWorkSql(
        SocialWorkReportQuery query,
        ReportScope scope)
    {
        var parameters = new DynamicParameters();
        parameters.Add("TargetDays", TargetSocialWorkDays);
        var semesterFilterSql = string.Empty;
        if (query.SemesterId.HasValue)
        {
            parameters.Add("SemesterId", query.SemesterId.Value, DbType.Guid);
            semesterFilterSql = " AND act.semester_id = @SemesterId";
        }

        var innerWhere = new StringBuilder(@"
            WHERE u.is_deleted = FALSE
              AND EXISTS (
                  SELECT 1 FROM user_roles ur
                  INNER JOIN roles r ON r.id = ur.role_id
                  WHERE ur.user_id = u.id AND r.code = 'STUDENT'
              )");

        if (scope.CreatedByOnly.HasValue)
        {
            parameters.Add("CreatedByOnly", scope.CreatedByOnly.Value);
            innerWhere.Append(@"
              AND EXISTS (
                  SELECT 1 FROM activity_registrations ar_ext
                  INNER JOIN activities a_ext ON a_ext.id = ar_ext.activity_id
                  WHERE ar_ext.user_id = u.id AND a_ext.created_by = @CreatedByOnly
              )");
        }
        else if (!scope.IsSchoolWide)
        {
            if (scope.AllowedFacultyIds.Count > 0)
            {
                parameters.Add("AllowedFacultyIds", scope.AllowedFacultyIds.ToArray());
                innerWhere.Append(" AND u.faculty_id = ANY(@AllowedFacultyIds)");
            }
            else
            {
                innerWhere.Append(" AND 1 = 0");
            }
        }

        if (query.ClassId.HasValue)
        {
            parameters.Add("ClassId", query.ClassId.Value);
            innerWhere.Append(" AND u.class_id = @ClassId");
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            parameters.Add("SearchPattern", $"%{query.Search.Trim()}%");
            innerWhere.Append(" AND (LOWER(u.full_name) LIKE LOWER(@SearchPattern) OR LOWER(COALESCE(u.student_code, '')) LIKE LOWER(@SearchPattern))");
        }

        var cteSql = $@"
            WITH student_summary AS (
                SELECT
                    u.id AS user_id,
                    COALESCE(u.student_code, '') AS student_code,
                    u.full_name AS full_name,
                    COALESCE(c.name, '') AS class_name,
                    COALESCE(f.name, '') AS faculty_name,
                    COALESCE(SUM(CASE
                        WHEN l.entry_type IN ('ACTIVITY_COMPLETED', 'APPEAL_APPROVED')
                             AND l.is_revoked = FALSE
                             {semesterFilterSql}
                        THEN l.days_awarded ELSE 0 END), 0)::numeric(6,1) AS semester_days,
                    COALESCE(SUM(CASE
                        WHEN l.entry_type IN ('ACTIVITY_COMPLETED', 'APPEAL_APPROVED')
                             AND l.is_revoked = FALSE
                        THEN l.days_awarded ELSE 0 END), 0)::numeric(6,1) AS cumulative_total_days,
                    COALESCE(SUM(CASE
                        WHEN l.entry_type = 'ABSENT_WARNING' AND l.is_revoked = FALSE
                        THEN 1 ELSE 0 END), 0)::int AS absent_warning_count
                FROM users u
                LEFT JOIN classes c ON c.id = u.class_id
                LEFT JOIN faculties f ON f.id = u.faculty_id
                LEFT JOIN social_work_ledger l ON l.user_id = u.id
                LEFT JOIN activities act ON act.id = l.activity_id
                {innerWhere}
                GROUP BY u.id, u.student_code, u.full_name, c.name, f.name
            )";

        var outerWhere = query.CompletionStatus switch
        {
            "COMPLETED" => "WHERE cumulative_total_days >= @TargetDays",
            "INCOMPLETE" => "WHERE cumulative_total_days < @TargetDays",
            _ => string.Empty
        };

        var direction = string.Equals(query.SortOrder, "desc", StringComparison.OrdinalIgnoreCase) ? "DESC" : "ASC";
        var orderBy = (query.SortBy?.Trim().ToLowerInvariant()) switch
        {
            "fullname" => $"full_name {direction}",
            "semesterdays" => $"semester_days {direction}, student_code ASC",
            "cumulativetotaldays" => $"cumulative_total_days {direction}, student_code ASC",
            "absentwarningcount" => $"absent_warning_count {direction}, student_code ASC",
            _ => $"student_code {direction}"
        };

        return (cteSql, outerWhere, orderBy, parameters);
    }
}
