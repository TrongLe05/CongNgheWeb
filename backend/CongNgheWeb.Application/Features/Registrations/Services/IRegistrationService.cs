using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Activities.DTOs;
using CongNgheWeb.Application.Features.Registrations.DTOs;

namespace CongNgheWeb.Application.Features.Registrations.Services;

public interface IRegistrationService
{
    Task<RegistrationResultDto> RegisterAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<MyRegistrationStatusDto> GetMyRegistrationAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task CancelOwnAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<RegistrationResultDto> SubmitCancelRequestAsync(Guid activityId, CancelRequestDto request, CancellationToken cancellationToken = default);
    Task<RegistrationResultDto> ReviewCancelRequestAsync(Guid activityId, Guid registrationId, CancelReviewRequest request, CancellationToken cancellationToken = default);
    Task RemoveStudentAsync(Guid activityId, Guid registrationId, RemoveRegistrationRequest request, CancellationToken cancellationToken = default);
    Task<PagedResult<RegistrationListItemDto>> GetRegistrationsAsync(Guid activityId, RegistrationQueryParams query, CancellationToken cancellationToken = default);
    Task<(byte[] Content, string FileName)> ExportRegistrationsExcelAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ActivityWhitelistRuleDto>> GetWhitelistsAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ActivityWhitelistRuleDto>> UpdateWhitelistsAsync(Guid activityId, UpdateWhitelistsRequest request, CancellationToken cancellationToken = default);
}
