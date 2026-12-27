using CongNgheWeb.Domain.Entities;
using CongNgheWeb.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;

namespace CongNgheWeb.UnitTest.Persistence;

public class ModelConfigurationTests
{
    private static AppDbContext CreateDesignTimeContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql("Host=localhost;Database=test;Username=postgres;Password=postgres")
            .Options;

        return new AppDbContext(options);
    }

    [Fact]
    public void Model_ContainsAll21CoreTables()
    {
        using var context = CreateDesignTimeContext();
        var tableNames = context.Model.GetEntityTypes()
            .Select(e => e.GetTableName())
            .Where(name => !string.IsNullOrWhiteSpace(name))
            .ToHashSet(StringComparer.Ordinal);

        string[] expectedTables =
        [
            "faculties",
            "cohorts",
            "classes",
            "semesters",
            "activity_categories",
            "users",
            "roles",
            "permissions",
            "user_roles",
            "role_permissions",
            "refresh_tokens",
            "password_reset_otps",
            "activities",
            "activity_whitelists",
            "activity_registrations",
            "attendance_sessions",
            "attendance_records",
            "attendance_appeals",
            "social_work_ledger",
            "notifications",
            "audit_logs"
        ];

        Assert.Equal(21, expectedTables.Length);
        foreach (var table in expectedTables)
        {
            Assert.Contains(table, tableNames);
        }
    }

    [Fact]
    public void SocialWorkDays_UsesNumeric4Scale1()
    {
        using var context = CreateDesignTimeContext();

        var activityType = context.Model.FindEntityType(typeof(Activity))!;
        var socialWorkDaysProp = activityType.FindProperty(nameof(Activity.SocialWorkDays))!;
        Assert.Equal("numeric(4,1)", socialWorkDaysProp.GetColumnType());

        var ledgerType = context.Model.FindEntityType(typeof(SocialWorkLedger))!;
        var daysAwardedProp = ledgerType.FindProperty(nameof(SocialWorkLedger.DaysAwarded))!;
        Assert.Equal("numeric(4,1)", daysAwardedProp.GetColumnType());
    }

    [Fact]
    public void PartialUniqueIndexes_AndNullsNotDistinct_AreConfigured()
    {
        using var context = CreateDesignTimeContext();

        // users: partial unique email & student_code WHERE is_deleted = false
        var userType = context.Model.FindEntityType(typeof(User))!;
        var userIndexes = userType.GetIndexes().ToList();
        Assert.Contains(userIndexes, i =>
            i.IsUnique &&
            i.Properties.Any(p => p.Name == nameof(User.Email)) &&
            (i.GetFilter() ?? string.Empty).Contains("is_deleted = false", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(userIndexes, i =>
            i.IsUnique &&
            i.Properties.Any(p => p.Name == nameof(User.StudentCode)) &&
            (i.GetFilter() ?? string.Empty).Contains("is_deleted = false", StringComparison.OrdinalIgnoreCase));

        // social_work_ledger: partial unique (user_id, activity_id) WHERE entry_type IN ('ACTIVITY_COMPLETED', 'APPEAL_APPROVED')
        var ledgerType = context.Model.FindEntityType(typeof(SocialWorkLedger))!;
        Assert.Contains(ledgerType.GetIndexes(), i =>
            i.IsUnique &&
            i.Properties.Select(p => p.Name).SequenceEqual([nameof(SocialWorkLedger.UserId), nameof(SocialWorkLedger.ActivityId)]) &&
            (i.GetFilter() ?? string.Empty).Contains("ACTIVITY_COMPLETED", StringComparison.Ordinal) &&
            (i.GetFilter() ?? string.Empty).Contains("APPEAL_APPROVED", StringComparison.Ordinal));

        // semesters: partial unique WHERE is_current = true
        var semesterType = context.Model.FindEntityType(typeof(Semester))!;
        Assert.Contains(semesterType.GetIndexes(), i =>
            i.IsUnique &&
            i.Properties.Any(p => p.Name == nameof(Semester.IsCurrent)) &&
            (i.GetFilter() ?? string.Empty).Contains("is_current = true", StringComparison.OrdinalIgnoreCase));

        // user_roles: UNIQUE NULLS NOT DISTINCT (user_id, role_id, faculty_id)
        var designTimeModel = context.GetService<IDesignTimeModel>().Model;
        var userRoleType = designTimeModel.FindEntityType(typeof(UserRole))!;
        Assert.Contains(userRoleType.GetIndexes(), i =>
            i.IsUnique &&
            i.GetAreNullsDistinct() == false &&
            i.Properties.Select(p => p.Name).SequenceEqual([nameof(UserRole.UserId), nameof(UserRole.RoleId), nameof(UserRole.FacultyId)]));
    }

    [Fact]
    public void DbSeeder_DefinesDefaultRolesAndStandardPermissions()
    {
        var roleCodes = DbSeeder.DefaultRoles.Select(r => r.Code).ToHashSet(StringComparer.Ordinal);
        Assert.Contains("ADMIN", roleCodes);
        Assert.Contains("ORGANIZER", roleCodes);
        Assert.Contains("STAFF", roleCodes);
        Assert.Contains("STUDENT", roleCodes);

        var permissionCodes = DbSeeder.StandardPermissions.Select(p => p.Code).ToHashSet(StringComparer.Ordinal);
        string[] expectedPermissions =
        [
            "roles.manage",
            "catalogs.manage",
            "users.manage",
            "users.import",
            "activities.view",
            "activities.create",
            "activities.manage",
            "activities.approve",
            "registrations.create",
            "registrations.manage",
            "attendance.checkin",
            "attendance.manage",
            "reports.view",
            "reports.export",
            "audit.view"
        ];

        foreach (var code in expectedPermissions)
        {
            Assert.Contains(code, permissionCodes);
        }
    }
}
