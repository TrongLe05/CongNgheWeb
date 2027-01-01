using CongNgheWeb.Application.Common.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Middleware;

public sealed class GlobalExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GlobalExceptionHandler> _logger;
    private readonly IHostEnvironment _environment;

    public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger, IHostEnvironment environment)
    {
        _logger = logger;
        _environment = environment;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        _logger.LogError(exception, "Unhandled exception while processing {Method} {Path}",
            httpContext.Request.Method, httpContext.Request.Path);

        var (statusCode, title, isClientSafe) = exception switch
        {
            AppException appEx => (appEx.StatusCode, appEx.Title, true),
            ArgumentException => (StatusCodes.Status400BadRequest, "Bad Request", true),
            UnauthorizedAccessException => (StatusCodes.Status403Forbidden, "Forbidden", true),
            KeyNotFoundException => (StatusCodes.Status404NotFound, "Not Found", true),
            _ => (StatusCodes.Status500InternalServerError, "Internal Server Error", false)
        };

        var detail = isClientSafe || _environment.IsDevelopment()
            ? exception.Message
            : "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.";

        var problemDetails = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = detail,
            Instance = httpContext.Request.Path
        };
        problemDetails.Extensions["traceId"] = httpContext.TraceIdentifier;

        httpContext.Response.StatusCode = statusCode;
        await httpContext.Response.WriteAsJsonAsync(
            problemDetails,
            options: null,
            contentType: "application/problem+json",
            cancellationToken: cancellationToken);
        return true;
    }
}
