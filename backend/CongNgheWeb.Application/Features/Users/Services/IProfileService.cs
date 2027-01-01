using CongNgheWeb.Application.Features.Users.DTOs;

namespace CongNgheWeb.Application.Features.Users.Services;

public interface IProfileService
{
    Task<UserDetailDto> GetMyProfileAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<UserDetailDto> UpdateMyProfileAsync(Guid userId, UpdateMyProfileRequest request, CancellationToken cancellationToken = default);
    Task<SocialWorkSummaryDto> GetMySocialWorkSummaryAsync(Guid userId, int page = 1, int pageSize = 20, CancellationToken cancellationToken = default);
}
