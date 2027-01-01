using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Domain.Entities;
using CongNgheWeb.Infrastructure.Security;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Moq;

namespace CongNgheWeb.IntegrationTest.Files;

public class FilesControllerTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public FilesControllerTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidPngBytes() =>
        [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D];

    private WebApplicationFactory<Program> CreateFactoryWithSnapshot(
        UserAccessSnapshot snapshot,
        Mock<IFileStorageService>? storageMock = null,
        Mock<IActivityRepository>? activityRepoMock = null)
    {
        var providerMock = new Mock<IUserAccessProvider>();
        providerMock.Setup(p => p.GetSnapshotAsync(snapshot.UserId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(snapshot);

        var fileStorage = storageMock ?? new Mock<IFileStorageService>();
        fileStorage.Setup(s => s.UploadAsync(
                It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((Stream _, string folder, string _, string contentType, CancellationToken _) =>
                new FileUploadResult("ctxh-storage", $"{folder}/test.png", contentType, 12));
        fileStorage.Setup(s => s.CreateSignedUrlAsync(
                It.IsAny<string>(), It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((string path, int _, CancellationToken _) => $"https://supabase.local/signed/{path}");

        var activityRepo = activityRepoMock ?? new Mock<IActivityRepository>();

        return _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IUserAccessProvider>();
                services.AddScoped(_ => providerMock.Object);
                services.RemoveAll<IFileStorageService>();
                services.AddScoped(_ => fileStorage.Object);
                services.RemoveAll<IActivityRepository>();
                services.AddScoped(_ => activityRepo.Object);
            });
        });
    }

    private static string CreateJwt(WebApplicationFactory<Program> factory, Guid userId, bool mustChangePassword = false)
    {
        using var scope = factory.Services.CreateScope();
        var options = scope.ServiceProvider.GetRequiredService<IOptions<JwtOptions>>();
        var generator = new JwtTokenGenerator(options);
        return generator.GenerateAccessToken(new User
        {
            Id = userId,
            Email = "test@dthu.edu.vn",
            StudentCode = "0023412345",
            MustChangePassword = mustChangePassword
        }).Token;
    }

    [Fact]
    public async Task Upload_Unauthenticated_Returns401Unauthorized()
    {
        using var client = _factory.CreateClient();
        using var content = new MultipartFormDataContent();
        content.Add(new ByteArrayContent(CreateValidPngBytes()), "file", "avatar.png");
        content.Add(new StringContent("avatars"), "folder");

        var response = await client.PostAsync("/api/v1/files/upload", content);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Upload_StudentToCovers_Returns403Forbidden()
    {
        var studentId = Guid.NewGuid();
        var snapshot = new UserAccessSnapshot(
            studentId, false, false, false,
            new HashSet<string>(["STUDENT"]),
            new HashSet<string>(["activities.view", "registrations.create"]),
            new HashSet<Guid>(),
            false);

        using var factory = CreateFactoryWithSnapshot(snapshot);
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(factory, studentId));

        using var content = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(CreateValidPngBytes());
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        content.Add(fileContent, "file", "cover.png");
        content.Add(new StringContent("covers"), "folder");
        content.Add(new StringContent(Guid.NewGuid().ToString()), "activityId");

        var response = await client.PostAsync("/api/v1/files/upload", content);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Upload_OrganizerToCovers_Returns201Created()
    {
        var organizerId = Guid.NewGuid();
        var activityId = Guid.NewGuid();
        var facultyId = Guid.NewGuid();
        var snapshot = new UserAccessSnapshot(
            organizerId, false, false, false,
            new HashSet<string>(["ORGANIZER"]),
            new HashSet<string>(["activities.create", "activities.manage"]),
            new HashSet<Guid>([facultyId]),
            false);

        var activityRepoMock = new Mock<IActivityRepository>();
        activityRepoMock.Setup(r => r.GetByIdWithDetailsAsync(activityId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Activity { Id = activityId, FacultyId = facultyId, CreatedBy = organizerId, Title = "Test" });

        using var factory = CreateFactoryWithSnapshot(snapshot, activityRepoMock: activityRepoMock);
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(factory, organizerId));

        using var content = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(CreateValidPngBytes());
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        content.Add(fileContent, "file", "cover.png");
        content.Add(new StringContent("covers"), "folder");
        content.Add(new StringContent(activityId.ToString()), "activityId");

        var response = await client.PostAsync("/api/v1/files/upload", content);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("ctxh-storage", body.GetProperty("bucket").GetString());
        Assert.StartsWith($"covers/{activityId}/", body.GetProperty("objectPath").GetString());
    }

    [Fact]
    public async Task Upload_CreatorToCoversBeforeActivitySaved_Returns201Created()
    {
        var creatorId = Guid.NewGuid();
        var draftActivityId = Guid.NewGuid();
        var snapshot = new UserAccessSnapshot(
            creatorId, false, false, false,
            new HashSet<string>(["ORGANIZER"]),
            new HashSet<string>(["activities.create"]),
            new HashSet<Guid>(),
            false);

        var activityRepoMock = new Mock<IActivityRepository>();
        activityRepoMock.Setup(r => r.GetByIdWithDetailsAsync(draftActivityId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((Activity?)null);

        using var factory = CreateFactoryWithSnapshot(snapshot, activityRepoMock: activityRepoMock);
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(factory, creatorId));

        using var content = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(CreateValidPngBytes());
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        content.Add(fileContent, "file", "draft-cover.png");
        content.Add(new StringContent("covers"), "folder");
        content.Add(new StringContent(draftActivityId.ToString()), "activityId");

        var response = await client.PostAsync("/api/v1/files/upload", content);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task SignedUrl_StudentAccessingOtherStudentEvidence_Returns403Forbidden()
    {
        var studentA = Guid.NewGuid();
        var studentB = Guid.NewGuid();
        var activityId = Guid.NewGuid();
        var snapshot = new UserAccessSnapshot(
            studentA, false, false, false,
            new HashSet<string>(["STUDENT"]),
            new HashSet<string>(["activities.view", "attendance.checkin"]),
            new HashSet<Guid>(),
            false);

        using var factory = CreateFactoryWithSnapshot(snapshot);
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(factory, studentA));

        var otherPath = $"evidences/{activityId}/{studentB}/proof.png";
        var forbiddenResp = await client.GetAsync($"/api/v1/files/signed-url?path={Uri.EscapeDataString(otherPath)}");
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenResp.StatusCode);

        var ownPath = $"evidences/{activityId}/{studentA}/proof.png";
        var okResp = await client.GetAsync($"/api/v1/files/signed-url?path={Uri.EscapeDataString(ownPath)}");
        Assert.Equal(HttpStatusCode.OK, okResp.StatusCode);
    }

    [Fact]
    public async Task ForcePasswordChange_LockedAndDeletedUsers_BlockedWith403()
    {
        var userId = Guid.NewGuid();
        var mustChangeSnapshot = new UserAccessSnapshot(
            userId, false, false, MustChangePassword: true,
            new HashSet<string>(["STUDENT"]),
            new HashSet<string>(["activities.view"]),
            new HashSet<Guid>(),
            false);

        using (var factory = CreateFactoryWithSnapshot(mustChangeSnapshot))
        using (var client = factory.CreateClient())
        {
            client.DefaultRequestHeaders.Authorization =
                new AuthenticationHeaderValue("Bearer", CreateJwt(factory, userId, mustChangePassword: true));
            var resp = await client.GetAsync("/api/v1/auth/me");
            Assert.Equal(HttpStatusCode.Forbidden, resp.StatusCode);
        }

        var lockedSnapshot = mustChangeSnapshot with { MustChangePassword = false, IsLocked = true };
        using (var factory = CreateFactoryWithSnapshot(lockedSnapshot))
        using (var client = factory.CreateClient())
        {
            client.DefaultRequestHeaders.Authorization =
                new AuthenticationHeaderValue("Bearer", CreateJwt(factory, userId));
            var resp = await client.GetAsync("/api/v1/auth/me");
            Assert.Equal(HttpStatusCode.Forbidden, resp.StatusCode);
        }

        var deletedSnapshot = mustChangeSnapshot with { MustChangePassword = false, IsDeleted = true };
        using (var factory = CreateFactoryWithSnapshot(deletedSnapshot))
        using (var client = factory.CreateClient())
        {
            client.DefaultRequestHeaders.Authorization =
                new AuthenticationHeaderValue("Bearer", CreateJwt(factory, userId));
            var resp = await client.GetAsync("/api/v1/auth/me");
            Assert.Equal(HttpStatusCode.Forbidden, resp.StatusCode);
        }
    }

    [Fact]
    public async Task ChangePassword_ThenCallMeWithNewAccessToken_Returns200OkImmediately()
    {
        var userId = Guid.NewGuid();
        var mustChange = true;

        var providerMock = new Mock<IUserAccessProvider>();
        providerMock.Setup(p => p.GetSnapshotAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => new UserAccessSnapshot(
                userId, false, false, mustChange,
                new HashSet<string>(["STUDENT"]),
                new HashSet<string>(["activities.view"]),
                new HashSet<Guid>(),
                false));

        var user = new User
        {
            Id = userId,
            Email = "sv@dthu.edu.vn",
            StudentCode = "0023412345",
            FullName = "Nguyễn Văn A",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("Old@12345"),
            MustChangePassword = true
        };

        var authRepoMock = new Mock<IAuthRepository>();
        authRepoMock.Setup(r => r.FindUserByIdWithRolesAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        authRepoMock.Setup(r => r.RevokeAllUserRefreshTokensAsync(userId, It.IsAny<DateTimeOffset>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        var refreshRepoMock = new Mock<IRepository<RefreshToken>>();
        var uowMock = new Mock<IUnitOfWork>();
        uowMock.Setup(u => u.Repository<RefreshToken>()).Returns(refreshRepoMock.Object);
        uowMock.Setup(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()))
            .Callback(() => mustChange = user.MustChangePassword)
            .ReturnsAsync(1);

        using var factory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IUserAccessProvider>();
                services.AddScoped(_ => providerMock.Object);
                services.RemoveAll<IAuthRepository>();
                services.AddScoped(_ => authRepoMock.Object);
                services.RemoveAll<IUnitOfWork>();
                services.AddScoped(_ => uowMock.Object);
            });
        });

        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", CreateJwt(factory, userId, mustChangePassword: true));

        // 1. Before password change: /auth/me returns 403
        var beforeResp = await client.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.Forbidden, beforeResp.StatusCode);

        // 2. Call /auth/change-password -> returns 200 OK with new tokens
        var changeResp = await client.PostAsJsonAsync("/api/v1/auth/change-password", new
        {
            currentPassword = "Old@12345",
            newPassword = "NewStrong@Password1",
            confirmNewPassword = "NewStrong@Password1"
        });
        Assert.Equal(HttpStatusCode.OK, changeResp.StatusCode);

        var changeBody = await changeResp.Content.ReadFromJsonAsync<JsonElement>();
        var newToken = changeBody.GetProperty("accessToken").GetString();
        Assert.False(string.IsNullOrWhiteSpace(newToken));
        Assert.False(changeBody.GetProperty("mustChangePassword").GetBoolean());

        // 3. Immediately call /auth/me with new token -> returns 200 OK (no 403 deadlock!)
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", newToken);
        var afterResp = await client.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.OK, afterResp.StatusCode);
    }
}
