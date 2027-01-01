using System.Text.Json;
using CongNgheWeb.API.Middleware;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;

namespace CongNgheWeb.IntegrationTest;

public class GlobalExceptionHandlerTests
{
    [Fact]
    public async Task TryHandleAsync_InProduction_HidesInternalMessageAndStackTrace()
    {
        var env = new Mock<IHostEnvironment>();
        env.SetupGet(e => e.EnvironmentName).Returns(Environments.Production);

        var handler = new GlobalExceptionHandler(NullLogger<GlobalExceptionHandler>.Instance, env.Object);
        var context = new DefaultHttpContext();
        context.Request.Method = "GET";
        context.Request.Path = "/api/v1/test";
        context.TraceIdentifier = "trace-prod-001";
        context.Response.Body = new MemoryStream();

        var handled = await handler.TryHandleAsync(
            context,
            new Exception("Sensitive SQL error at line 42"),
            CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(StatusCodes.Status500InternalServerError, context.Response.StatusCode);
        Assert.StartsWith("application/problem+json", context.Response.ContentType);

        context.Response.Body.Position = 0;
        var body = await JsonSerializer.DeserializeAsync<JsonElement>(context.Response.Body);
        var detail = body.GetProperty("detail").GetString() ?? string.Empty;

        Assert.DoesNotContain("Sensitive SQL error", detail);
        Assert.Equal("trace-prod-001", body.GetProperty("traceId").GetString());
    }

    [Fact]
    public async Task TryHandleAsync_InvalidOperationException_InProduction_Returns500WithoutLeakingInternalMessage()
    {
        var env = new Mock<IHostEnvironment>();
        env.SetupGet(e => e.EnvironmentName).Returns(Environments.Production);

        var handler = new GlobalExceptionHandler(NullLogger<GlobalExceptionHandler>.Instance, env.Object);
        var context = new DefaultHttpContext();
        context.Request.Method = "POST";
        context.Request.Path = "/api/v1/files/upload";
        context.Response.Body = new MemoryStream();

        await handler.TryHandleAsync(
            context,
            new InvalidOperationException("Supabase Storage is not configured (Supabase:ServiceRoleKey)"),
            CancellationToken.None);

        Assert.Equal(StatusCodes.Status500InternalServerError, context.Response.StatusCode);
        context.Response.Body.Position = 0;
        var body = await JsonSerializer.DeserializeAsync<JsonElement>(context.Response.Body);
        var detail = body.GetProperty("detail").GetString() ?? string.Empty;
        Assert.DoesNotContain("ServiceRoleKey", detail);
    }
}
