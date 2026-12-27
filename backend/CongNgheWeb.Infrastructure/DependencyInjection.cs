using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Infrastructure.Persistence;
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

        services.Configure<SupabaseStorageOptions>(configuration.GetSection(SupabaseStorageOptions.SectionName));
        services.AddHttpClient<IFileStorageService, SupabaseStorageService>();

        // Default no-op implementations for cross-module interfaces (overridden in Plans 1, 5, 6, 7)
        services.AddSingleton<IRealtimePublisher, NoOpRealtimePublisher>();
        services.AddScoped<IAuditWriter, NoOpAuditWriter>();
        services.AddScoped<IMandatoryAssignmentService, NoOpMandatoryAssignmentService>();
        services.AddSingleton<IPermissionCacheInvalidator, NoOpPermissionCacheInvalidator>();

        return services;
    }
}
