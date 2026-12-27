using CongNgheWeb.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace CongNgheWeb.Infrastructure.Persistence;

public static class DbSeeder
{
    public sealed record RoleSeed(string Code, string Name, string ScopeType, bool IsSystem);
    public sealed record PermissionSeed(string Code, string Module, string Description);

    public static readonly IReadOnlyList<RoleSeed> DefaultRoles =
    [
        new("ADMIN", "Quản trị viên", "SCHOOL", true),
        new("ORGANIZER", "Ban tổ chức", "FACULTY", true),
        new("STAFF", "Cán bộ Khoa", "FACULTY", true),
        new("STUDENT", "Sinh viên", "SELF", true)
    ];

    public static readonly IReadOnlyList<PermissionSeed> StandardPermissions =
    [
        new("roles.manage", "Roles", "Quản lý vai trò, ma trận quyền và gán vai trò cho người dùng"),
        new("catalogs.manage", "Catalogs", "Quản lý danh mục Khoa, Lớp, Khóa học, Học kỳ, Loại hoạt động"),
        new("users.manage", "Users", "Xem, tạo lẻ, sửa, khóa/mở khóa, reset mật khẩu, xóa mềm tài khoản"),
        new("users.import", "Users", "Import tài khoản sinh viên hàng loạt từ Excel/CSV"),
        new("activities.view", "Activities", "Xem danh sách và chi tiết hoạt động CTXH"),
        new("activities.create", "Activities", "Tạo hoạt động CTXH mới"),
        new("activities.manage", "Activities", "Sửa, hủy và quản lý hoạt động theo phạm vi"),
        new("activities.approve", "Activities", "Duyệt hoặc từ chối hoạt động chờ duyệt"),
        new("registrations.create", "Registrations", "Sinh viên đăng ký, hủy hoặc xin phép vắng hoạt động"),
        new("registrations.manage", "Registrations", "Quản lý danh sách đăng ký, loại SV, duyệt đơn xin hủy, xuất Excel"),
        new("attendance.checkin", "Attendance", "Sinh viên điểm danh và gửi khiếu nại minh chứng"),
        new("attendance.manage", "Attendance", "Mở/đóng phiên điểm danh, điểm danh thủ công, duyệt bất thường và khiếu nại"),
        new("reports.view", "Reports", "Xem Dashboard thống kê theo phạm vi"),
        new("reports.export", "Reports", "Xuất báo cáo tổng hợp Excel/PDF"),
        new("audit.view", "Audit", "Tra cứu nhật ký hệ thống")
    ];

    private static readonly Dictionary<string, string[]> DefaultRolePermissionMap = new(StringComparer.Ordinal)
    {
        ["ADMIN"] = StandardPermissions.Select(p => p.Code).ToArray(),
        ["ORGANIZER"] =
        [
            "activities.view", "activities.create", "activities.manage", "activities.approve",
            "registrations.manage", "attendance.manage", "reports.view", "reports.export"
        ],
        ["STAFF"] =
        [
            "activities.view", "activities.create", "activities.manage",
            "registrations.manage", "attendance.manage", "reports.view", "reports.export"
        ],
        ["STUDENT"] =
        [
            "activities.view", "registrations.create", "attendance.checkin"
        ]
    };

    public static async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken = default)
    {
        // 1. Seed Roles
        var existingRoles = await context.Roles.ToDictionaryAsync(r => r.Code, StringComparer.Ordinal, cancellationToken);
        foreach (var seed in DefaultRoles)
        {
            if (!existingRoles.ContainsKey(seed.Code))
            {
                var role = new Role
                {
                    Code = seed.Code,
                    Name = seed.Name,
                    ScopeType = seed.ScopeType,
                    IsSystem = seed.IsSystem
                };
                context.Roles.Add(role);
                existingRoles[seed.Code] = role;
            }
        }

        // 2. Seed Permissions
        var existingPermissions = await context.Permissions.ToDictionaryAsync(p => p.Code, StringComparer.Ordinal, cancellationToken);
        foreach (var seed in StandardPermissions)
        {
            if (!existingPermissions.ContainsKey(seed.Code))
            {
                var permission = new Permission
                {
                    Code = seed.Code,
                    Module = seed.Module,
                    Description = seed.Description
                };
                context.Permissions.Add(permission);
                existingPermissions[seed.Code] = permission;
            }
        }

        await context.SaveChangesAsync(cancellationToken);

        // 3. Seed RolePermissions
        var existingLinks = await context.RolePermissions
            .Select(rp => new { rp.RoleId, rp.PermissionId })
            .ToListAsync(cancellationToken);
        var linkSet = existingLinks.Select(x => (x.RoleId, x.PermissionId)).ToHashSet();

        foreach (var (roleCode, permCodes) in DefaultRolePermissionMap)
        {
            if (!existingRoles.TryGetValue(roleCode, out var role)) continue;

            foreach (var permCode in permCodes)
            {
                if (!existingPermissions.TryGetValue(permCode, out var perm)) continue;
                if (!linkSet.Contains((role.Id, perm.Id)))
                {
                    context.RolePermissions.Add(new RolePermission
                    {
                        RoleId = role.Id,
                        PermissionId = perm.Id
                    });
                    linkSet.Add((role.Id, perm.Id));
                }
            }
        }

        // 4. Seed Default Admin User
        const string defaultAdminEmail = "admin@dthu.edu.vn";
        var adminUser = await context.Users
            .FirstOrDefaultAsync(u => u.Email == defaultAdminEmail && !u.IsDeleted, cancellationToken);

        if (adminUser is null)
        {
            adminUser = new User
            {
                Email = defaultAdminEmail,
                FullName = "Quản trị viên Hệ thống",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123456"),
                MustChangePassword = true,
                IsLocked = false,
                IsDeleted = false,
                CreatedAt = DateTimeOffset.UtcNow
            };
            context.Users.Add(adminUser);
            await context.SaveChangesAsync(cancellationToken);

            var adminRole = existingRoles["ADMIN"];
            context.UserRoles.Add(new UserRole
            {
                UserId = adminUser.Id,
                RoleId = adminRole.Id,
                FacultyId = null
            });
        }

        await context.SaveChangesAsync(cancellationToken);
    }
}
