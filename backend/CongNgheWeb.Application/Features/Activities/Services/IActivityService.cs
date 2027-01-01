using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Activities.DTOs;

namespace CongNgheWeb.Application.Features.Activities.Services;

public interface IActivityService
{
    Task<PagedResult<ActivitySummaryDto>> GetActivitiesAsync(ActivityQueryParams query, CancellationToken cancellationToken = default);
    Task<PagedResult<ActivitySummaryDto>> GetArchivedActivitiesAsync(ActivityQueryParams query, CancellationToken cancellationToken = default);
    Task<ActivityDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ActivityDetailDto> CreateAsync(CreateActivityRequest request, CancellationToken cancellationToken = default);
    Task<ActivityDetailDto> UpdateAsync(Guid id, UpdateActivityRequest request, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ActivityDetailDto> SubmitAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ActivityDetailDto> ApproveAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ActivityDetailDto> RejectAsync(Guid id, RejectActivityRequest request, CancellationToken cancellationToken = default);
    Task<ActivityDetailDto> CancelAsync(Guid id, CancelActivityRequest request, CancellationToken cancellationToken = default);
}
