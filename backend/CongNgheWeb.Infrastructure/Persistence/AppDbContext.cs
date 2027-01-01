using CongNgheWeb.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace CongNgheWeb.Infrastructure.Persistence;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Faculty> Faculties => Set<Faculty>();
    public DbSet<Cohort> Cohorts => Set<Cohort>();
    public DbSet<ClassRoom> Classes => Set<ClassRoom>();
    public DbSet<Semester> Semesters => Set<Semester>();
    public DbSet<ActivityCategory> ActivityCategories => Set<ActivityCategory>();

    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<Permission> Permissions => Set<Permission>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<PasswordResetOtp> PasswordResetOtps => Set<PasswordResetOtp>();

    public DbSet<Activity> Activities => Set<Activity>();
    public DbSet<ActivityWhitelist> ActivityWhitelists => Set<ActivityWhitelist>();
    public DbSet<ActivityRegistration> ActivityRegistrations => Set<ActivityRegistration>();

    public DbSet<AttendanceSession> AttendanceSessions => Set<AttendanceSession>();
    public DbSet<AttendanceRecord> AttendanceRecords => Set<AttendanceRecord>();
    public DbSet<AttendanceAppeal> AttendanceAppeals => Set<AttendanceAppeal>();
    public DbSet<SocialWorkLedger> SocialWorkLedgers => Set<SocialWorkLedger>();

    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
