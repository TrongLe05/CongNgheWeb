using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using CongNgheWeb.API.Authorization;
using CongNgheWeb.API.Hubs;
using CongNgheWeb.API.Middleware;
using CongNgheWeb.API.RealTime;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Infrastructure;
using CongNgheWeb.Infrastructure.Persistence;
using CongNgheWeb.Infrastructure.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.IdentityModel.Tokens;
using Scalar.AspNetCore;
using Serilog;

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateLogger();

try
{
    var builder = WebApplication.CreateBuilder(args);

    builder.Host.UseSerilog((context, services, configuration) =>
        configuration
            .ReadFrom.Configuration(context.Configuration)
            .ReadFrom.Services(services)
            .Enrich.FromLogContext()
            .WriteTo.Console());

    builder.Services.AddControllers();
    builder.Services.AddSignalR();
    builder.Services.AddOpenApi();
    builder.Services.AddMemoryCache();
    builder.Services.AddHttpContextAccessor();

    builder.Services.AddProblemDetails(options =>
    {
        options.CustomizeProblemDetails = ctx =>
        {
            ctx.ProblemDetails.Extensions["traceId"] = ctx.HttpContext.TraceIdentifier;
        };
    });
    builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.ForwardLimit = 1;
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
    });

    var defaultOrigins = builder.Environment.IsDevelopment()
        ? "http://localhost:3000,http://127.0.0.1:3000,https://trongle05.app,https://www.trongle05.app"
        : "https://trongle05.app,https://www.trongle05.app";

    var allowedOrigins = (builder.Configuration["Cors:AllowedOrigins"] ?? defaultOrigins)
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    builder.Services.AddCors(options =>
    {
        options.AddPolicy("DefaultCors", policy =>
        {
            policy.WithOrigins(allowedOrigins)
                .AllowAnyHeader()
                .AllowAnyMethod()
                .AllowCredentials();
        });
    });

    builder.Services.AddInfrastructure(builder.Configuration);
    builder.Services.AddSingleton<IRealtimePublisher, SignalRRealtimePublisher>();

    // JWT Bearer Authentication
    var jwtSection = builder.Configuration.GetSection(JwtOptions.SectionName);
    var jwtOptions = jwtSection.Get<JwtOptions>() ?? new JwtOptions();
    var defaultDevSecret = new JwtOptions().Secret;
    if (!builder.Environment.IsDevelopment() &&
        (string.IsNullOrWhiteSpace(jwtOptions.Secret) ||
         string.Equals(jwtOptions.Secret, defaultDevSecret, StringComparison.Ordinal) ||
         Encoding.UTF8.GetByteCount(jwtOptions.Secret) < 32))
    {
        throw new InvalidOperationException(
            "Jwt:Secret must be explicitly configured with at least 32 bytes outside Development.");
    }
    var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.Secret));

    builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        .AddJwtBearer(options =>
        {
            options.MapInboundClaims = false;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwtOptions.Issuer,
                ValidAudience = jwtOptions.Audience,
                IssuerSigningKey = signingKey,
                ClockSkew = TimeSpan.FromSeconds(30)
            };
            options.Events = new JwtBearerEvents
            {
                OnMessageReceived = context =>
                {
                    var accessToken = context.Request.Query["access_token"];
                    var path = context.HttpContext.Request.Path;
                    if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/ctxh"))
                    {
                        context.Token = accessToken;
                    }
                    return Task.CompletedTask;
                }
            };
        });

    // Dynamic RBAC Authorization + IMemoryCache (TTL 2 minutes)
    builder.Services.AddSingleton(sp => new UserAccessCacheService(
        sp.GetRequiredService<IMemoryCache>(),
        sp.GetRequiredService<IServiceScopeFactory>()));
    builder.Services.AddSingleton<IUserAccessCacheService>(sp => sp.GetRequiredService<UserAccessCacheService>());
    builder.Services.AddSingleton<IPermissionCacheInvalidator>(sp => sp.GetRequiredService<UserAccessCacheService>());
    builder.Services.AddSingleton<IAuthorizationPolicyProvider, PermissionPolicyProvider>();
    builder.Services.AddSingleton<IAuthorizationHandler, PermissionAuthorizationHandler>();
    builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
    builder.Services.AddAuthorization();

    // Rate Limiting: 5 requests / 1 minute for login, forgot-password/otp, reset-password
    builder.Services.AddRateLimiter(options =>
    {
        options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        options.OnRejected = async (context, cancellationToken) =>
        {
            var problem = new ProblemDetails
            {
                Status = StatusCodes.Status429TooManyRequests,
                Title = "Too Many Requests",
                Detail = "Bạn đã thao tác quá nhiều lần. Vui lòng thử lại sau 1 phút.",
                Instance = context.HttpContext.Request.Path
            };
            problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;

            context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
            await context.HttpContext.Response.WriteAsJsonAsync(
                problem,
                options: null,
                contentType: "application/problem+json",
                cancellationToken: cancellationToken);
        };

        options.AddPolicy("AuthSensitive", httpContext =>
        {
            var ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
            var path = httpContext.Request.Path.Value?.ToLowerInvariant() ?? string.Empty;
            var identifier = httpContext.Items.TryGetValue("RateLimitIdentifier", out var idObj) && idObj is string idStr && !string.IsNullOrWhiteSpace(idStr)
                ? idStr
                : "anon";
            var partitionKey = $"{ip}:{path}:{identifier}";

            return RateLimitPartition.GetFixedWindowLimiter(partitionKey, _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0
            });
        });
    });

    var app = builder.Build();

    app.UseForwardedHeaders();
    app.UseExceptionHandler();
    app.UseSerilogRequestLogging();

    if (app.Environment.IsDevelopment())
    {
        app.MapOpenApi();
        app.MapScalarApiReference();
    }

    app.UseCors("DefaultCors");

    // Extract identifier/email for IP + identifier rate-limit partitioning on auth endpoints
    app.Use(async (context, next) =>
    {
        var path = context.Request.Path.Value ?? string.Empty;
        if (HttpMethods.IsPost(context.Request.Method) &&
            (path.Equals("/api/v1/auth/login", StringComparison.OrdinalIgnoreCase) ||
             path.Equals("/api/v1/auth/forgot-password/otp", StringComparison.OrdinalIgnoreCase) ||
             path.Equals("/api/v1/auth/reset-password", StringComparison.OrdinalIgnoreCase)) &&
            (context.Request.ContentLength is null || context.Request.ContentLength is > 0 and <= 4096))
        {
            context.Request.EnableBuffering();
            try
            {
                using var doc = await JsonDocument.ParseAsync(context.Request.Body, cancellationToken: context.RequestAborted);
                if (doc.RootElement.ValueKind == JsonValueKind.Object)
                {
                    foreach (var prop in doc.RootElement.EnumerateObject())
                    {
                        if (prop.Value.ValueKind == JsonValueKind.String &&
                            (prop.Name.Equals("identifier", StringComparison.OrdinalIgnoreCase) ||
                             prop.Name.Equals("email", StringComparison.OrdinalIgnoreCase)))
                        {
                            var val = prop.Value.GetString()?.Trim().ToLowerInvariant();
                            if (!string.IsNullOrWhiteSpace(val))
                            {
                                context.Items["RateLimitIdentifier"] = val;
                                break;
                            }
                        }
                    }
                }
            }
            catch
            {
                // Ignore malformed JSON; model binding will handle 400
            }
            finally
            {
                context.Request.Body.Position = 0;
            }
        }

        await next();
    });

    app.UseRateLimiter();
    app.UseAuthentication();
    app.UseMiddleware<ForcePasswordChangeMiddleware>();
    app.UseAuthorization();

    app.MapGet("/health", async (IDbHealthChecker dbHealthChecker, CancellationToken ct) =>
    {
        var isConnected = await dbHealthChecker.CanConnectAsync(ct);
        var payload = new
        {
            status = isConnected ? "Healthy" : "Unhealthy",
            database = isConnected ? "Connected" : "Disconnected",
            timestampUtc = DateTime.UtcNow
        };

        return isConnected
            ? Results.Ok(payload)
            : Results.Json(payload, statusCode: StatusCodes.Status503ServiceUnavailable);
    })
    .WithName("HealthCheck")
    .AllowAnonymous();

    app.MapControllers();
    app.MapHub<CtxhHub>("/hubs/ctxh");

    if (args.Contains("--seed", StringComparer.OrdinalIgnoreCase))
    {
        using var scope = app.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await DbSeeder.SeedAsync(dbContext);
        Log.Information("Database seeding completed successfully.");
        return;
    }

    app.Run();
}
catch (Exception ex) when (ex is not HostAbortedException)
{
    Log.Fatal(ex, "Application terminated unexpectedly.");
    throw;
}
finally
{
    Log.CloseAndFlush();
}

public partial class Program { }
