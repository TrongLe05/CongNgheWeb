using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Users.DTOs;

namespace CongNgheWeb.Application.Features.Users.Services;

public interface IUserManagementService
{
    Task<PagedResult<UserListItemDto>> GetUsersAsync(UserQueryParams query, CancellationToken cancellationToken = default);
    Task<UserDetailDto> GetUserByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<CreateUserResponse> CreateUserAsync(CreateUserRequest request, Guid? actorId, CancellationToken cancellationToken = default);
    Task<UserDetailDto> UpdateUserAsync(Guid id, UpdateUserRequest request, Guid? actorId, CancellationToken cancellationToken = default);
    Task<UserDetailDto> SetLockStatusAsync(Guid id, LockUserRequest request, Guid actorId, CancellationToken cancellationToken = default);
    Task<ResetPasswordAdminResponse> ResetPasswordAsync(Guid id, ResetPasswordAdminRequest request, Guid? actorId, CancellationToken cancellationToken = default);
    Task DeleteUserAsync(Guid id, Guid actorId, CancellationToken cancellationToken = default);
    byte[] GenerateImportTemplate();
    Task<ImportStudentsResult> ImportStudentsAsync(Stream fileStream, string fileName, Guid classId, string passwordMode, Guid? actorId, CancellationToken cancellationToken = default);
}
