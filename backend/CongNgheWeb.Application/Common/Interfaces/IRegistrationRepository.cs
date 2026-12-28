using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Registrations.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Common.Interfaces;

public interface IRegistrationRepository
{
    Task<Activity?> GetActivityForUpdateAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<Activity?> GetActivityWithWhitelistsAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<UserRegistrationContext?> GetUserContextAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<ActivityRegistration?> GetRegistrationAsync(Guid activityId, Guid userId, CancellationToken cancellationToken = default);
    Task<ActivityRegistration?> GetRegistrationByIdAsync(Guid activityId, Guid registrationId, CancellationToken cancellationToken = default);
    Task<string?> FindOverlappingActivityTitleAsync(Guid userId, Guid excludeActivityId, DateTimeOffset startTime, DateTimeOffset endTime, CancellationToken cancellationToken = default);
    Task<int> CountNormalRegisteredAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<int> CountSeparateQuotaRegisteredAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<int> CountWaitlistedAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<int?> GetWaitlistPositionAsync(Guid activityId, Guid userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ActivityRegistration>> GetWaitlistQueueAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<PagedResult<RegistrationListItemDto>> GetRegistrationsPagedAsync(Guid activityId, RegistrationQueryParams query, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<RegistrationListItemDto>> GetAllRegistrationsForExportAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<bool> HasAbsentWarningAsync(Guid activityId, Guid userId, CancellationToken cancellationToken = default);
    Task<int> RevokeAbsentWarningsAsync(Guid activityId, Guid userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ActivityWhitelist>> GetWhitelistsAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task ReplaceWhitelistsAsync(Guid activityId, IReadOnlyList<ActivityWhitelist> newRules, CancellationToken cancellationToken = default);

    // For MandatoryAssignmentService
    Task<IReadOnlyList<UserRegistrationContext>> GetActiveStudentsAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Activity>> GetUpcomingMandatoryActivitiesAsync(DateTimeOffset utcNow, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ActivityRegistration>> GetOverlappingNonMandatoryRegistrationsAsync(Guid userId, Guid excludeActivityId, DateTimeOffset startTime, DateTimeOffset endTime, CancellationToken cancellationToken = default);
}

public interface IRegistrationExcelExporter
{
    byte[] ExportRegistrations(string activityTitle, IReadOnlyList<RegistrationListItemDto> registrations);
}
