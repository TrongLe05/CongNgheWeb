using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using CongNgheWeb.API.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Middleware;

public sealed class ForcePasswordChangeMiddleware
{
    private static readonly string[] AllowedPathsWhenMustChange =
    [
        "/api/v1/auth/change-password",
        "/api/v1/auth/logout",
        "/health"
    ];

    private readonly RequestDelegate _next;

    public ForcePasswordChangeMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context, IUserAccessCacheService accessCache)
    {
        if (context.User.Identity?.IsAuthenticated == true)
        {
            var sub = context.User.FindFirstValue(JwtRegisteredClaimNames.Sub)
                ?? context.User.FindFirstValue(ClaimTypes.NameIdentifier);

            if (Guid.TryParse(sub, out var userId))
            {
                var snapshot = await accessCache.GetUserAccessAsync(userId, context.RequestAborted);
                if (snapshot is null || snapshot.IsLocked || snapshot.IsDeleted)
                {
                    await WriteForbiddenProblemAsync(
                        context,
                        "Tài khoản đã bị khóa hoặc vô hiệu hóa.");
                    return;
                }

                context.Items[UserAccessCacheService.HttpContextItemKey] = snapshot;

                if (snapshot.MustChangePassword)
                {
                    var path = context.Request.Path.Value ?? string.Empty;
                    var isAllowed = AllowedPathsWhenMustChange.Any(p =>
                        path.StartsWith(p, StringComparison.OrdinalIgnoreCase));

                    if (!isAllowed)
                    {
                        await WriteForbiddenProblemAsync(
                            context,
                            "Bạn bắt buộc phải đổi mật khẩu lần đầu trước khi sử dụng hệ thống.");
                        return;
                    }
                }
            }
        }

        await _next(context);
    }

    private static async Task WriteForbiddenProblemAsync(HttpContext context, string detail)
    {
        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status403Forbidden,
            Title = "Forbidden",
            Detail = detail,
            Instance = context.Request.Path
        };
        problem.Extensions["traceId"] = context.TraceIdentifier;

        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        await context.Response.WriteAsJsonAsync(
            problem,
            options: null,
            contentType: "application/problem+json",
            cancellationToken: context.RequestAborted);
    }
}
