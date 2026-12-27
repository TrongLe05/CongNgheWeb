namespace CongNgheWeb.Application.Common.Interfaces;

public interface ICurrentUserService
{
    Guid? UserId { get; }
    bool IsAuthenticated { get; }
    IReadOnlySet<string> Roles { get; }
    IReadOnlySet<string> Permissions { get; }
    IReadOnlySet<Guid> FacultyScopes { get; }
    bool IsSchoolWideAdmin { get; }
    bool HasPermission(string permissionCode);
    bool CanManageFaculty(Guid facultyId);
}

public sealed record UserAccessSnapshot(
    Guid UserId,
    bool IsLocked,
    bool IsDeleted,
    bool MustChangePassword,
    IReadOnlySet<string> Roles,
    IReadOnlySet<string> Permissions,
    IReadOnlySet<Guid> FacultyScopes,
    bool IsSchoolWideAdmin);

public interface IUserAccessProvider
{
    Task<UserAccessSnapshot?> GetSnapshotAsync(Guid userId, CancellationToken cancellationToken = default);
}
