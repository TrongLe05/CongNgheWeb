using System.Text.Json;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Audit.Services;
using CongNgheWeb.Infrastructure.Audit;
using Moq;

namespace CongNgheWeb.UnitTest.Audit;

public sealed class AuditWriterTests
{
    [Fact]
    public void SanitizeToJson_RemovesPasswordOtpAndTokenFieldsRecursively()
    {
        var payload = new
        {
            email = "sv@dthu.edu.vn",
            passwordHash = "bcrypt-secret-hash",
            password = "RawPassword123!",
            otpHash = "sha256-otp",
            token = "jwt-access-token",
            refreshToken = "jwt-refresh-token",
            nested = new
            {
                fullName = "Nguyễn Văn A",
                tokenHash = "nested-token-hash",
                secretKey = "top-secret"
            }
        };

        var json = AuditPayloadSanitizer.SanitizeToJson(payload);

        Assert.NotNull(json);
        Assert.Contains("sv@dthu.edu.vn", json);
        Assert.Contains("Nguyễn Văn A", json);

        using var doc = JsonDocument.Parse(json!);
        var root = doc.RootElement;
        Assert.False(root.TryGetProperty("passwordHash", out _));
        Assert.False(root.TryGetProperty("password", out _));
        Assert.False(root.TryGetProperty("otpHash", out _));
        Assert.False(root.TryGetProperty("token", out _));
        Assert.False(root.TryGetProperty("refreshToken", out _));

        var nested = root.GetProperty("nested");
        Assert.False(nested.TryGetProperty("tokenHash", out _));
        Assert.False(nested.TryGetProperty("secretKey", out _));
    }

    [Fact]
    public async Task QueryAuditLogsAsync_NormalizesPagingAndReturnsPagedResult()
    {
        var repoMock = new Mock<IAuditQueryRepository>();
        var actorId = Guid.NewGuid();
        var item = new AuditLogDto(
            Guid.NewGuid(),
            actorId,
            "Quản trị viên",
            "ACTIVITY_APPROVED",
            "Activity",
            Guid.NewGuid().ToString(),
            "{\"status\":\"PENDING\"}",
            "{\"status\":\"UPCOMING\"}",
            "127.0.0.1",
            DateTimeOffset.UtcNow);

        repoMock.Setup(r => r.GetPagedAsync(
                actorId,
                "Activity",
                "ACTIVITY_APPROVED",
                null,
                null,
                "createdAt",
                "desc",
                1,
                20,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(([item], 1));

        var sut = new AuditQueryService(repoMock.Object);
        var result = await sut.GetAuditLogsAsync(
            new AuditLogQueryFilter(actorId, "Activity", "ACTIVITY_APPROVED", null, null, "createdAt", "desc", 0, 500));

        Assert.Equal(1, result.Page);
        Assert.Equal(20, result.PageSize);
        Assert.Equal(1, result.TotalCount);
        Assert.Single(result.Items);
        Assert.Equal("ACTIVITY_APPROVED", result.Items[0].Action);
    }
}
