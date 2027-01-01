namespace CongNgheWeb.Application.Features.Reports.DTOs;

public sealed record MonthlyActivityPointDto(
    string Month,
    int ActivityCount,
    int ParticipantCount);

public sealed record DashboardReportDto(
    int TotalStudents,
    int TotalActivities,
    decimal AverageAttendanceRatePercent,
    int StudentsMetTargetCount,
    int StudentsBelowTargetCount,
    IReadOnlyList<MonthlyActivityPointDto> MonthlyActivities);

public sealed record SocialWorkStudentRowDto(
    Guid UserId,
    string StudentCode,
    string FullName,
    string ClassName,
    string FacultyName,
    decimal SemesterDays,
    decimal CumulativeTotalDays,
    decimal TargetDays,
    bool IsCompleted,
    int AbsentWarningCount);

public sealed record SocialWorkReportQuery(
    Guid? FacultyId = null,
    Guid? ClassId = null,
    Guid? SemesterId = null,
    string? CompletionStatus = "ALL", // ALL | COMPLETED | INCOMPLETE
    string? Search = null,
    string? SortBy = "studentCode",
    string? SortOrder = "asc",
    int Page = 1,
    int PageSize = 20);

public sealed record SocialWorkExportQuery(
    string Format,
    Guid? FacultyId = null,
    Guid? ClassId = null,
    Guid? SemesterId = null,
    string? CompletionStatus = "ALL");

public sealed record ExportFileResult(
    byte[] Content,
    string ContentType,
    string FileName);

public sealed record ReportScope(
    bool IsSchoolWide,
    IReadOnlyList<Guid> AllowedFacultyIds,
    Guid? CreatedByOnly);
