using CongNgheWeb.Application.Common.Models;

namespace CongNgheWeb.Application.Features.Users.DTOs;

public sealed record UserQueryParams(
    string? Search = null,
    Guid? FacultyId = null,
    Guid? ClassId = null,
    Guid? RoleId = null,
    bool? IsLocked = null,
    string? SortBy = null,
    string? SortOrder = null,
    int Page = 1,
    int PageSize = 20);

public sealed record UserRoleBriefDto(
    Guid RoleId,
    string RoleCode,
    string RoleName,
    string ScopeType,
    Guid? FacultyId,
    string? FacultyCode,
    string? FacultyName);

public sealed record UserListItemDto(
    Guid Id,
    string? StudentCode,
    string Email,
    string FullName,
    string? Phone,
    Guid? FacultyId,
    string? FacultyCode,
    string? FacultyName,
    Guid? ClassId,
    string? ClassCode,
    Guid? CohortId,
    string? CohortCode,
    bool IsLocked,
    bool MustChangePassword,
    DateTimeOffset CreatedAt,
    IReadOnlyList<UserRoleBriefDto> Roles);

public sealed record UserDetailDto(
    Guid Id,
    string? StudentCode,
    string Email,
    string FullName,
    string? AvatarUrl,
    string? Phone,
    string? Address,
    Guid? FacultyId,
    string? FacultyCode,
    string? FacultyName,
    Guid? ClassId,
    string? ClassCode,
    string? ClassName,
    Guid? CohortId,
    string? CohortCode,
    string? CohortName,
    bool IsLocked,
    bool MustChangePassword,
    DateTimeOffset CreatedAt,
    IReadOnlyList<UserRoleBriefDto> Roles,
    IReadOnlyList<string> Permissions);

public sealed record RoleAssignmentRequestItem(Guid RoleId, Guid? FacultyId);

public sealed record CreateUserRequest(
    string? StudentCode,
    string Email,
    string FullName,
    string? Phone,
    string? Address,
    Guid? FacultyId,
    Guid? ClassId,
    Guid? CohortId,
    string PasswordMode,
    IReadOnlyList<RoleAssignmentRequestItem>? RoleAssignments);

public sealed record CreateUserResponse(
    UserDetailDto User,
    string GeneratedPassword);

public sealed record UpdateUserRequest(
    string? StudentCode,
    string Email,
    string FullName,
    string? Phone,
    string? Address,
    Guid? FacultyId,
    Guid? ClassId,
    Guid? CohortId);

public sealed record LockUserRequest(bool IsLocked);

public sealed record ResetPasswordAdminRequest(string PasswordMode);

public sealed record ResetPasswordAdminResponse(
    Guid UserId,
    string GeneratedPassword,
    bool MustChangePassword);

public sealed record StudentImportRow(
    int RowNumber,
    string StudentCode,
    string FullName,
    string Email,
    string? Phone,
    string? Address);

public sealed record ImportRowError(int RowNumber, string Reason);

public sealed record GeneratedCredentialItem(
    int RowNumber,
    string StudentCode,
    string Email,
    string FullName,
    string TemporaryPassword);

public sealed record ImportStudentsResult(
    int ImportedCount,
    int FailedCount,
    IReadOnlyList<ImportRowError> Errors,
    IReadOnlyList<GeneratedCredentialItem> GeneratedCredentials);

public sealed record UpdateMyProfileRequest(
    string? AvatarUrl,
    string? Phone,
    string? Address);

public sealed record SocialWorkHistoryItemDto(
    Guid ActivityId,
    string Title,
    DateTimeOffset StartTime,
    string RegistrationStatus,
    decimal DaysAwarded,
    string VisualState,
    bool HasDisciplineWarning);

public sealed record SocialWorkSummaryDto(
    decimal TotalDays,
    decimal TargetDays,
    bool IsCompleted,
    PagedResult<SocialWorkHistoryItemDto> History);
