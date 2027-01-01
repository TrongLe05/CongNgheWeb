using CongNgheWeb.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CongNgheWeb.Infrastructure.Persistence;

public sealed class UserAccessProvider : IUserAccessProvider
{
    private readonly AppDbContext _dbContext;

    public UserAccessProvider(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<UserAccessSnapshot?> GetSnapshotAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _dbContext.Users
            .AsNoTracking()
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
                    .ThenInclude(r => r.RolePermissions)
                        .ThenInclude(rp => rp.Permission)
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);

        if (user is null)
        {
            return null;
        }

        var roles = new HashSet<string>(StringComparer.Ordinal);
        var permissions = new HashSet<string>(StringComparer.Ordinal);
        var facultyScopes = new HashSet<Guid>();
        var isSchoolWideAdmin = false;

        foreach (var ur in user.UserRoles)
        {
            if (ur.Role is null) continue;

            roles.Add(ur.Role.Code);
            if (string.Equals(ur.Role.Code, "ADMIN", StringComparison.OrdinalIgnoreCase))
            {
                isSchoolWideAdmin = true;
            }

            if (ur.FacultyId.HasValue)
            {
                facultyScopes.Add(ur.FacultyId.Value);
            }
            else if (string.Equals(ur.Role.ScopeType, "SCHOOL", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(ur.Role.Code, "ORGANIZER", StringComparison.OrdinalIgnoreCase))
            {
                // School-wide role (ScopeType == SCHOOL or school-wide ORGANIZER with FacultyId == null)
                isSchoolWideAdmin = true;
            }

            foreach (var rp in ur.Role.RolePermissions)
            {
                if (rp.Permission is not null)
                {
                    permissions.Add(rp.Permission.Code);
                }
            }
        }

        return new UserAccessSnapshot(
            user.Id,
            user.IsLocked,
            user.IsDeleted,
            user.MustChangePassword,
            roles,
            permissions,
            facultyScopes,
            isSchoolWideAdmin);
    }
}
