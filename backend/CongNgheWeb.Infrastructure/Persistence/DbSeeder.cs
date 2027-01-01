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

        // 5. Seed Default Sample Catalogs (for Role Scope & Testing)
        var cnttFaculty = await context.Faculties
            .FirstOrDefaultAsync(f => f.Code == "CNTT", cancellationToken);
        if (cnttFaculty is null)
        {
            cnttFaculty = new Faculty
            {
                Code = "CNTT",
                Name = "Khoa Công nghệ Thông tin",
                IsActive = true
            };
            context.Faculties.Add(cnttFaculty);
            await context.SaveChangesAsync(cancellationToken);
        }

        var k23Cohort = await context.Cohorts
            .FirstOrDefaultAsync(c => c.Code == "K23", cancellationToken);
        if (k23Cohort is null)
        {
            k23Cohort = new Cohort
            {
                Code = "K23",
                Name = "Khóa 2023",
                AdmissionYear = 2023
            };
            context.Cohorts.Add(k23Cohort);
            await context.SaveChangesAsync(cancellationToken);
        }

        var cnttClass = await context.Classes
            .FirstOrDefaultAsync(c => c.Code == "DHCNTT23A", cancellationToken);
        if (cnttClass is null)
        {
            cnttClass = new ClassRoom
            {
                Code = "DHCNTT23A",
                Name = "Đại học Công nghệ Thông tin 23A",
                FacultyId = cnttFaculty.Id,
                CohortId = k23Cohort.Id
            };
            context.Classes.Add(cnttClass);
            await context.SaveChangesAsync(cancellationToken);
        }

        var hasAnySemester = await context.Semesters.AnyAsync(cancellationToken);
        if (!hasAnySemester)
        {
            context.Semesters.Add(new Semester
            {
                Name = "Học kỳ 1",
                AcademicYear = "2026-2027",
                StartDate = new DateOnly(2026, 9, 1),
                EndDate = new DateOnly(2027, 1, 31),
                IsCurrent = true
            });
            await context.SaveChangesAsync(cancellationToken);
        }

        var hasAnyCategory = await context.ActivityCategories.AnyAsync(cancellationToken);
        if (!hasAnyCategory)
        {
            context.ActivityCategories.Add(new ActivityCategory
            {
                Name = "Tình nguyện cộng đồng",
                Description = "Các hoạt động tình nguyện, vệ sinh môi trường và an sinh xã hội"
            });
            await context.SaveChangesAsync(cancellationToken);
        }

        // 6. Seed 1 Default Account per Remaining Role (ORGANIZER, STAFF, STUDENT)
        var roleAccounts = new[]
        {
            new
            {
                Email = "organizer@dthu.edu.vn",
                Password = "Organizer@123456",
                FullName = "Ban tổ chức CTXH",
                StudentCode = (string?)null,
                RoleCode = "ORGANIZER",
                FacultyId = (Guid?)cnttFaculty.Id,
                CohortId = (Guid?)null,
                ClassId = (Guid?)null,
                RoleFacultyId = (Guid?)cnttFaculty.Id
            },
            new
            {
                Email = "staff@dthu.edu.vn",
                Password = "Staff@123456",
                FullName = "Cán bộ Khoa CNTT",
                StudentCode = (string?)null,
                RoleCode = "STAFF",
                FacultyId = (Guid?)cnttFaculty.Id,
                CohortId = (Guid?)null,
                ClassId = (Guid?)null,
                RoleFacultyId = (Guid?)cnttFaculty.Id
            },
            new
            {
                Email = "student@dthu.edu.vn",
                Password = "Student@123456",
                FullName = "Nguyễn Văn Sinh Viên",
                StudentCode = (string?)"0023410001",
                RoleCode = "STUDENT",
                FacultyId = (Guid?)cnttFaculty.Id,
                CohortId = (Guid?)k23Cohort.Id,
                ClassId = (Guid?)cnttClass.Id,
                RoleFacultyId = (Guid?)null
            }
        };

        foreach (var acc in roleAccounts)
        {
            var existingUser = await context.Users
                .FirstOrDefaultAsync(u => u.Email == acc.Email && !u.IsDeleted, cancellationToken);

            if (existingUser is null)
            {
                var newUser = new User
                {
                    Email = acc.Email,
                    StudentCode = acc.StudentCode,
                    FullName = acc.FullName,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(acc.Password),
                    FacultyId = acc.FacultyId,
                    CohortId = acc.CohortId,
                    ClassId = acc.ClassId,
                    MustChangePassword = false,
                    IsLocked = false,
                    IsDeleted = false,
                    CreatedAt = DateTimeOffset.UtcNow
                };
                context.Users.Add(newUser);
                await context.SaveChangesAsync(cancellationToken);

                if (existingRoles.TryGetValue(acc.RoleCode, out var role))
                {
                    context.UserRoles.Add(new UserRole
                    {
                        UserId = newUser.Id,
                        RoleId = role.Id,
                        FacultyId = acc.RoleFacultyId
                    });
                }
            }
        }

        await context.SaveChangesAsync(cancellationToken);
    }
}
