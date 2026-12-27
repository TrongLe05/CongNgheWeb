using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Catalogs.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Common.Interfaces;

public interface ICatalogRepository
{
    // Faculties
    Task<PagedResult<FacultyDto>> GetFacultiesAsync(CatalogQueryParams query, CancellationToken cancellationToken = default);
    Task<Faculty?> GetFacultyByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<bool> FacultyCodeExistsAsync(string code, Guid? excludeId = null, CancellationToken cancellationToken = default);
    Task<bool> FacultyHasReferencesAsync(Guid id, CancellationToken cancellationToken = default);

    // Cohorts
    Task<PagedResult<CohortDto>> GetCohortsAsync(CatalogQueryParams query, CancellationToken cancellationToken = default);
    Task<Cohort?> GetCohortByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<bool> CohortCodeExistsAsync(string code, Guid? excludeId = null, CancellationToken cancellationToken = default);
    Task<bool> CohortHasReferencesAsync(Guid id, CancellationToken cancellationToken = default);

    // Classes
    Task<PagedResult<ClassRoomDto>> GetClassesAsync(ClassQueryParams query, CancellationToken cancellationToken = default);
    Task<ClassRoom?> GetClassByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ClassRoomDto?> GetClassDtoByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<bool> ClassCodeExistsAsync(string code, Guid? excludeId = null, CancellationToken cancellationToken = default);
    Task<bool> ClassHasReferencesAsync(Guid id, CancellationToken cancellationToken = default);

    // Semesters
    Task<PagedResult<SemesterDto>> GetSemestersAsync(CatalogQueryParams query, CancellationToken cancellationToken = default);
    Task<Semester?> GetSemesterByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<bool> SemesterHasReferencesAsync(Guid id, CancellationToken cancellationToken = default);
    Task ClearCurrentSemesterFlagAsync(Guid? excludeSemesterId = null, CancellationToken cancellationToken = default);

    // Activity Categories
    Task<PagedResult<ActivityCategoryDto>> GetActivityCategoriesAsync(CatalogQueryParams query, CancellationToken cancellationToken = default);
    Task<ActivityCategory?> GetActivityCategoryByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<bool> ActivityCategoryNameExistsAsync(string name, Guid? excludeId = null, CancellationToken cancellationToken = default);
    Task<bool> ActivityCategoryHasReferencesAsync(Guid id, CancellationToken cancellationToken = default);
}
