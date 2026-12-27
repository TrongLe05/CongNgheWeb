namespace CongNgheWeb.Application.Features.Catalogs.DTOs;

public sealed record CatalogQueryParams(
    string? Search = null,
    string? SortBy = null,
    string? SortOrder = null,
    int Page = 1,
    int PageSize = 20);

public sealed record ClassQueryParams(
    Guid? FacultyId = null,
    Guid? CohortId = null,
    string? Search = null,
    string? SortBy = null,
    string? SortOrder = null,
    int Page = 1,
    int PageSize = 20);

public sealed record FacultyDto(Guid Id, string Code, string Name, bool IsActive);
public sealed record CreateFacultyRequest(string Code, string Name, bool IsActive = true);
public sealed record UpdateFacultyRequest(string Code, string Name, bool IsActive);

public sealed record CohortDto(Guid Id, string Code, string Name, int AdmissionYear);
public sealed record CreateCohortRequest(string Code, string Name, int AdmissionYear);
public sealed record UpdateCohortRequest(string Code, string Name, int AdmissionYear);

public sealed record ClassRoomDto(
    Guid Id,
    string Code,
    string Name,
    Guid FacultyId,
    string FacultyCode,
    string FacultyName,
    Guid CohortId,
    string CohortCode,
    string CohortName);

public sealed record CreateClassRoomRequest(string Code, string Name, Guid FacultyId, Guid CohortId);
public sealed record UpdateClassRoomRequest(string Code, string Name, Guid FacultyId, Guid CohortId);

public sealed record SemesterDto(
    Guid Id,
    string Name,
    string AcademicYear,
    DateOnly StartDate,
    DateOnly EndDate,
    bool IsCurrent);

public sealed record CreateSemesterRequest(
    string Name,
    string AcademicYear,
    DateOnly StartDate,
    DateOnly EndDate,
    bool IsCurrent = false);

public sealed record UpdateSemesterRequest(
    string Name,
    string AcademicYear,
    DateOnly StartDate,
    DateOnly EndDate,
    bool IsCurrent);

public sealed record ActivityCategoryDto(Guid Id, string Name, string? Description);
public sealed record CreateActivityCategoryRequest(string Name, string? Description);
public sealed record UpdateActivityCategoryRequest(string Name, string? Description);
