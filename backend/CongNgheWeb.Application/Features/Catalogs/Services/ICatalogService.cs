using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Catalogs.DTOs;

namespace CongNgheWeb.Application.Features.Catalogs.Services;

public interface ICatalogService
{
    // Faculties
    Task<PagedResult<FacultyDto>> GetFacultiesAsync(CatalogQueryParams query, CancellationToken cancellationToken = default);
    Task<FacultyDto> GetFacultyByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<FacultyDto> CreateFacultyAsync(CreateFacultyRequest request, CancellationToken cancellationToken = default);
    Task<FacultyDto> UpdateFacultyAsync(Guid id, UpdateFacultyRequest request, CancellationToken cancellationToken = default);
    Task DeleteFacultyAsync(Guid id, CancellationToken cancellationToken = default);

    // Cohorts
    Task<PagedResult<CohortDto>> GetCohortsAsync(CatalogQueryParams query, CancellationToken cancellationToken = default);
    Task<CohortDto> GetCohortByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<CohortDto> CreateCohortAsync(CreateCohortRequest request, CancellationToken cancellationToken = default);
    Task<CohortDto> UpdateCohortAsync(Guid id, UpdateCohortRequest request, CancellationToken cancellationToken = default);
    Task DeleteCohortAsync(Guid id, CancellationToken cancellationToken = default);

    // Classes
    Task<PagedResult<ClassRoomDto>> GetClassesAsync(ClassQueryParams query, CancellationToken cancellationToken = default);
    Task<ClassRoomDto> GetClassByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ClassRoomDto> CreateClassAsync(CreateClassRoomRequest request, CancellationToken cancellationToken = default);
    Task<ClassRoomDto> UpdateClassAsync(Guid id, UpdateClassRoomRequest request, CancellationToken cancellationToken = default);
    Task DeleteClassAsync(Guid id, CancellationToken cancellationToken = default);

    // Semesters
    Task<PagedResult<SemesterDto>> GetSemestersAsync(CatalogQueryParams query, CancellationToken cancellationToken = default);
    Task<SemesterDto> GetSemesterByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<SemesterDto> CreateSemesterAsync(CreateSemesterRequest request, CancellationToken cancellationToken = default);
    Task<SemesterDto> UpdateSemesterAsync(Guid id, UpdateSemesterRequest request, CancellationToken cancellationToken = default);
    Task DeleteSemesterAsync(Guid id, CancellationToken cancellationToken = default);

    // Activity Categories
    Task<PagedResult<ActivityCategoryDto>> GetActivityCategoriesAsync(CatalogQueryParams query, CancellationToken cancellationToken = default);
    Task<ActivityCategoryDto> GetActivityCategoryByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ActivityCategoryDto> CreateActivityCategoryAsync(CreateActivityCategoryRequest request, CancellationToken cancellationToken = default);
    Task<ActivityCategoryDto> UpdateActivityCategoryAsync(Guid id, UpdateActivityCategoryRequest request, CancellationToken cancellationToken = default);
    Task DeleteActivityCategoryAsync(Guid id, CancellationToken cancellationToken = default);
}
