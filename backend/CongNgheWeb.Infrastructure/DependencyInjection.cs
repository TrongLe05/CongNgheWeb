using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Audit.Services;
using CongNgheWeb.Application.Features.Auth.Services;
using CongNgheWeb.Application.Features.Catalogs.Services;
using CongNgheWeb.Application.Features.Reports.Services;
using CongNgheWeb.Application.Features.Activities.Services;
using CongNgheWeb.Application.Features.Attendance.Services;
using CongNgheWeb.Application.Features.Auth.Services;
using CongNgheWeb.Application.Features.Catalogs.Services;
using CongNgheWeb.Application.Features.Notifications.Services;
using CongNgheWeb.Application.Features.Registrations.Services;
using CongNgheWeb.Application.Features.Roles.Services;
using CongNgheWeb.Application.Features.Users.Services;
using CongNgheWeb.Infrastructure.BackgroundJobs;
using CongNgheWeb.Infrastructure.Audit;
using CongNgheWeb.Infrastructure.Email;
using CongNgheWeb.Infrastructure.ImportExport;
using CongNgheWeb.Infrastructure.Persistence;
using CongNgheWeb.Infrastructure.Security;
using CongNgheWeb.Infrastructure.Services;
using CongNgheWeb.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace CongNgheWeb.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");

        services.AddDbContext<AppDbContext>(options =>
        {
            if (!string.IsNullOrWhiteSpace(connectionString))
            {
                options.UseNpgsql(connectionString, npgsql =>
                {
                    npgsql.MigrationsAssembly(typeof(AppDbContext).Assembly.FullName);
                });
            }
            else
            {
                options.UseNpgsql("Host=localhost;Database=cong_nghe_web_db;Username=postgres;Password=postgres");
            }
        });

        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IDbConnectionFactory, NpgsqlConnectionFactory>();
        services.AddScoped<IDbHealthChecker, NpgsqlDbHealthChecker>();
        services.AddScoped<IAuthRepository, AuthRepository>();
        services.AddScoped<IUserAccessProvider, UserAccessProvider>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IRoleRepository, RoleRepository>();
        services.AddScoped<IRoleService, RoleService>();
        services.AddScoped<ICatalogRepository, CatalogRepository>();
        services.AddScoped<ICatalogService, CatalogService>();
        services.AddScoped<IUserManagementRepository, UserManagementRepository>();
        services.AddSingleton<IDefaultPasswordGenerator, DefaultPasswordGenerator>();
        services.AddSingleton<IStudentImportParser, StudentImportParser>();
        services.AddScoped<IUserManagementService, UserManagementService>();
        services.AddScoped<IProfileService, ProfileService>();
        services.AddScoped<IAuditQueryRepository, DapperAuditQueryRepository>();
        services.AddScoped<IAuditQueryService, AuditQueryService>();
        services.AddScoped<IReportRepository, DapperReportRepository>();
        services.AddSingleton<ISocialWorkReportExporter, SocialWorkReportExporter>();
        services.AddScoped<IReportService, ReportService>();
        services.AddScoped<IActivityRepository, ActivityRepository>();
        services.AddScoped<IActivityService, ActivityService>();
        services.AddScoped<IActivityLifecycleProcessor, ActivityLifecycleProcessor>();
        services.AddScoped<IRegistrationRepository, RegistrationRepository>();
        services.AddScoped<IRegistrationExcelExporter, RegistrationExcelExporter>();
        services.AddScoped<IRegistrationService, RegistrationService>();
        services.AddScoped<INotificationRepository, NotificationRepository>();
        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<IAttendanceRepository, AttendanceRepository>();
        services.AddScoped<IAttendanceService, AttendanceService>();
        services.AddScoped<AttendanceSettlementService>();
        services.AddHostedService<AttendanceSettlementWorker>();

        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<SmtpOptions>(configuration.GetSection(SmtpOptions.SectionName));
        services.AddSingleton<IPasswordHasher, PasswordHasher>();
        services.AddSingleton<IPasswordStrengthValidator, PasswordStrengthValidator>();
        services.AddSingleton<IJwtTokenGenerator, JwtTokenGenerator>();
        services.AddScoped<IEmailOtpSender, SmtpOtpSender>();

        services.Configure<SupabaseStorageOptions>(configuration.GetSection(SupabaseStorageOptions.SectionName));
        services.AddHttpClient<IFileStorageService, SupabaseStorageService>();

        // Default no-op implementations for cross-module interfaces (overridden in Plans 6, 7)
        services.AddSingleton<IRealtimePublisher, NoOpRealtimePublisher>();
        services.AddScoped<IAuditWriter, EfAuditWriter>();
        services.AddScoped<IMandatoryAssignmentService, MandatoryAssignmentService>();

        return services;
    }
}
