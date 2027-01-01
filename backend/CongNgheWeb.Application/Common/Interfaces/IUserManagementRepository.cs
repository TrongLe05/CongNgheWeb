using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Users.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Common.Interfaces;

public interface IStudentImportParser
{
    IReadOnlyList<StudentImportRow> Parse(Stream stream, string fileName);
    byte[] GenerateTemplateXlsx();
}

public sealed record SocialWorkHistoryRawRow(
    Guid ActivityId,
    string Title,
    DateTimeOffset StartTime,
    string RegistrationStatus,
    decimal DaysAwarded);

public interface IUserManagementRepository
{
    Task<PagedResult<UserListItemDto>> GetUsersAsync(UserQueryParams query, CancellationToken cancellationToken = default);
    Task<UserDetailDto?> GetUserDetailAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<User?> GetActiveUserByIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<bool> EmailExistsAsync(string email, Guid? excludeUserId = null, CancellationToken cancellationToken = default);
    Task<bool> StudentCodeExistsAsync(string studentCode, Guid? excludeUserId = null, CancellationToken cancellationToken = default);
    Task<HashSet<string>> GetExistingEmailsAsync(IEnumerable<string> emails, CancellationToken cancellationToken = default);
    Task<HashSet<string>> GetExistingStudentCodesAsync(IEnumerable<string> studentCodes, CancellationToken cancellationToken = default);
    Task<Faculty?> GetFacultyByIdAsync(Guid facultyId, CancellationToken cancellationToken = default);
    Task<ClassRoom?> GetClassWithRelationsByIdAsync(Guid classId, CancellationToken cancellationToken = default);
    Task<Role?> GetRoleByCodeAsync(string code, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Role>> GetRolesByIdsAsync(IEnumerable<Guid> roleIds, CancellationToken cancellationToken = default);
    Task<bool> UserHasRoleCodeAsync(Guid userId, string roleCode, CancellationToken cancellationToken = default);
    Task<int> CountActiveAdminUsersExcludingAsync(Guid excludeUserId, CancellationToken cancellationToken = default);
    Task<(decimal TotalDays, int TotalCount, IReadOnlyList<SocialWorkHistoryRawRow> Items)> GetSocialWorkSummaryDataAsync(
        Guid userId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);
}
