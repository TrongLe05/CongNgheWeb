using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Activities.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Common.Interfaces;

public interface IActivityRepository
{
    Task<PagedResult<ActivitySummaryDto>> GetActivitiesAsync(
        ActivityQueryParams query,
        bool isArchived,
        bool includeUnpublished,
        Guid? currentUserId,
        IReadOnlySet<Guid> facultyScopes,
        bool isSchoolWideAdmin,
        CancellationToken cancellationToken = default);

    Task<Activity?> GetByIdWithDetailsAsync(Guid id, CancellationToken cancellationToken = default);
    Task<int> GetActiveRegisteredCountAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<int> GetWaitlistedCountAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ActivityRegistration>> GetRegistrationsToCancelAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<bool> FacultyExistsAsync(Guid facultyId, CancellationToken cancellationToken = default);
    Task<bool> SemesterExistsAsync(Guid semesterId, CancellationToken cancellationToken = default);
    Task<bool> CategoryExistsAsync(Guid categoryId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Activity>> GetActivitiesForLifecycleAsync(CancellationToken cancellationToken = default);
    void ReplaceWhitelists(Activity activity, IEnumerable<ActivityWhitelist> newWhitelists);
}
