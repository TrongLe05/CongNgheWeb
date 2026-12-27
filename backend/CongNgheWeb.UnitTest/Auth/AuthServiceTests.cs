using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Auth.DTOs;
using CongNgheWeb.Application.Features.Auth.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Auth;

public class AuthServiceTests
{
    private readonly Mock<IAuthRepository> _authRepo = new();
    private readonly Mock<IUnitOfWork> _unitOfWork = new();
    private readonly Mock<IRepository<RefreshToken>> _refreshTokenRepo = new();
    private readonly Mock<IRepository<PasswordResetOtp>> _otpRepo = new();
    private readonly Mock<IPasswordHasher> _passwordHasher = new();
    private readonly Mock<IPasswordStrengthValidator> _passwordValidator = new();
    private readonly Mock<IJwtTokenGenerator> _jwtGenerator = new();
    private readonly Mock<IPermissionCacheInvalidator> _cacheInvalidator = new();
    private readonly Mock<IEmailOtpSender> _emailSender = new();

    private AuthService CreateSut()
    {
        _unitOfWork.Setup(u => u.Repository<RefreshToken>()).Returns(_refreshTokenRepo.Object);
        _unitOfWork.Setup(u => u.Repository<PasswordResetOtp>()).Returns(_otpRepo.Object);
        _unitOfWork.Setup(u => u.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

        _jwtGenerator.Setup(j => j.GenerateAccessToken(It.IsAny<User>()))
            .Returns(new GeneratedAccessToken("jwt-access-token", DateTimeOffset.UtcNow.AddHours(2)));
        _jwtGenerator.Setup(j => j.GenerateRefreshToken()).Returns("raw-refresh-token");
        _jwtGenerator.Setup(j => j.HashToken(It.IsAny<string>())).Returns<string>(t => $"hash:{t}");

        _passwordValidator.Setup(v => v.Validate(It.IsAny<string>())).Returns((true, null));

        return new AuthService(
            _authRepo.Object,
            _unitOfWork.Object,
            _passwordHasher.Object,
            _passwordValidator.Object,
            _jwtGenerator.Object,
            _cacheInvalidator.Object,
            _emailSender.Object);
    }

    private static User CreateSampleUser(
        bool isLocked = false,
        bool isDeleted = false,
        bool mustChangePassword = false)
    {
        var perm = new Permission { Id = Guid.NewGuid(), Code = "activities.view", Module = "Activities" };
        var role = new Role
        {
            Id = Guid.NewGuid(),
            Code = "STUDENT",
            Name = "Sinh viên",
            ScopeType = "SELF",
            RolePermissions = [new RolePermission { Permission = perm, PermissionId = perm.Id }]
        };
        var user = new User
        {
            Id = Guid.NewGuid(),
            StudentCode = "0023412345",
            Email = "sv@dthu.edu.vn",
            FullName = "Nguyễn Văn A",
            PasswordHash = "hashed-password",
            MustChangePassword = mustChangePassword,
            IsLocked = isLocked,
            IsDeleted = isDeleted
        };
        user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id, Role = role, User = user });
        return user;
    }

    [Fact]
    public async Task LoginAsync_WithValidEmail_ReturnsTokensAndUserPermissions()
    {
        var user = CreateSampleUser();
        _authRepo.Setup(r => r.FindUserByIdentifierAsync("sv@dthu.edu.vn", It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _passwordHasher.Setup(h => h.Verify("Strong@123", user.PasswordHash)).Returns(true);

        var sut = CreateSut();
        var result = await sut.LoginAsync(new LoginRequest("sv@dthu.edu.vn", "Strong@123"));

        Assert.Equal("jwt-access-token", result.AccessToken);
        Assert.Equal("raw-refresh-token", result.RefreshToken);
        Assert.False(result.MustChangePassword);
        Assert.Equal("0023412345", result.User.StudentCode);
        Assert.Contains("STUDENT", result.User.Roles);
        Assert.Contains("activities.view", result.User.Permissions);
        _refreshTokenRepo.Verify(r => r.AddAsync(It.Is<RefreshToken>(t =>
            t.UserId == user.Id && t.TokenHash == "hash:raw-refresh-token"), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task LoginAsync_WithValidStudentCode_ReturnsTokens()
    {
        var user = CreateSampleUser(mustChangePassword: true);
        _authRepo.Setup(r => r.FindUserByIdentifierAsync("0023412345", It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _passwordHasher.Setup(h => h.Verify("0023412345@Cnkt", user.PasswordHash)).Returns(true);

        var sut = CreateSut();
        var result = await sut.LoginAsync(new LoginRequest("0023412345", "0023412345@Cnkt"));

        Assert.True(result.MustChangePassword);
        Assert.Equal("sv@dthu.edu.vn", result.User.Email);
    }

    [Fact]
    public async Task LoginAsync_WithMissingCredentials_ThrowsBadRequest()
    {
        var sut = CreateSut();
        await Assert.ThrowsAsync<BadRequestException>(() => sut.LoginAsync(new LoginRequest("", "abc")));
        await Assert.ThrowsAsync<BadRequestException>(() => sut.LoginAsync(new LoginRequest("sv@dthu.edu.vn", "")));
    }

    [Fact]
    public async Task LoginAsync_WithWrongPassword_ThrowsUnauthorized()
    {
        var user = CreateSampleUser();
        _authRepo.Setup(r => r.FindUserByIdentifierAsync("sv@dthu.edu.vn", It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _passwordHasher.Setup(h => h.Verify("wrong", user.PasswordHash)).Returns(false);

        var sut = CreateSut();
        await Assert.ThrowsAsync<UnauthorizedException>(() => sut.LoginAsync(new LoginRequest("sv@dthu.edu.vn", "wrong")));
    }

    [Fact]
    public async Task LoginAsync_WhenUserLockedOrDeleted_ThrowsForbidden()
    {
        var lockedUser = CreateSampleUser(isLocked: true);
        _authRepo.Setup(r => r.FindUserByIdentifierAsync("locked@dthu.edu.vn", It.IsAny<CancellationToken>()))
            .ReturnsAsync(lockedUser);
        _passwordHasher.Setup(h => h.Verify("Strong@123", lockedUser.PasswordHash)).Returns(true);

        var sut = CreateSut();
        await Assert.ThrowsAsync<ForbiddenException>(() => sut.LoginAsync(new LoginRequest("locked@dthu.edu.vn", "Strong@123")));

        var deletedUser = CreateSampleUser(isDeleted: true);
        _authRepo.Setup(r => r.FindUserByIdentifierAsync("deleted@dthu.edu.vn", It.IsAny<CancellationToken>()))
            .ReturnsAsync(deletedUser);
        _passwordHasher.Setup(h => h.Verify("Strong@123", deletedUser.PasswordHash)).Returns(true);

        await Assert.ThrowsAsync<ForbiddenException>(() => sut.LoginAsync(new LoginRequest("deleted@dthu.edu.vn", "Strong@123")));

        // Wrong password on locked user must return 401 (no account status enumeration)
        _passwordHasher.Setup(h => h.Verify("Wrong@123", lockedUser.PasswordHash)).Returns(false);
        await Assert.ThrowsAsync<UnauthorizedException>(() => sut.LoginAsync(new LoginRequest("locked@dthu.edu.vn", "Wrong@123")));
    }

    [Fact]
    public async Task RefreshAsync_RotatesToken_AndRejectsRevokedToken()
    {
        var user = CreateSampleUser();
        var activeToken = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            TokenHash = "hash:old-token",
            ExpiresAt = DateTimeOffset.UtcNow.AddDays(7),
            RevokedAt = null
        };
        _authRepo.Setup(r => r.FindRefreshTokenByHashAsync("hash:old-token", It.IsAny<CancellationToken>()))
            .ReturnsAsync(activeToken);
        _authRepo.Setup(r => r.FindUserByIdWithRolesAsync(user.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);

        var sut = CreateSut();
        var refreshed = await sut.RefreshAsync(new RefreshTokenRequest("old-token"));

        Assert.NotNull(activeToken.RevokedAt);
        Assert.Equal("jwt-access-token", refreshed.AccessToken);
        Assert.Equal("raw-refresh-token", refreshed.RefreshToken);

        // Reusing now-revoked token must throw UnauthorizedException
        await Assert.ThrowsAsync<UnauthorizedException>(() => sut.RefreshAsync(new RefreshTokenRequest("old-token")));
    }

    [Fact]
    public async Task ChangePasswordAsync_ValidInput_UpdatesPasswordRevokesTokensInvalidatesCacheAndReturnsNewTokens()
    {
        var user = CreateSampleUser(mustChangePassword: true);
        _authRepo.Setup(r => r.FindUserByIdWithRolesAsync(user.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _passwordHasher.Setup(h => h.Verify("Old@1234", user.PasswordHash)).Returns(true);
        _passwordHasher.Setup(h => h.Hash("NewStrong@Password1")).Returns("new-hashed-password");

        var sut = CreateSut();
        var result = await sut.ChangePasswordAsync(
            user.Id,
            new ChangePasswordRequest("Old@1234", "NewStrong@Password1", "NewStrong@Password1"));

        Assert.False(user.MustChangePassword);
        Assert.Equal("new-hashed-password", user.PasswordHash);
        Assert.False(result.MustChangePassword);
        Assert.Equal("jwt-access-token", result.AccessToken);
        Assert.Equal("raw-refresh-token", result.RefreshToken);
        _authRepo.Verify(r => r.RevokeAllUserRefreshTokensAsync(user.Id, It.IsAny<DateTimeOffset>(), It.IsAny<CancellationToken>()), Times.Once);
        _cacheInvalidator.Verify(c => c.InvalidateUser(user.Id), Times.Once);
    }

    [Fact]
    public async Task ChangePasswordAsync_WrongCurrentPassword_ThrowsBadRequest()
    {
        var user = CreateSampleUser(mustChangePassword: true);
        _authRepo.Setup(r => r.FindUserByIdWithRolesAsync(user.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _passwordHasher.Setup(h => h.Verify("Wrong@1234", user.PasswordHash)).Returns(false);

        var sut = CreateSut();
        await Assert.ThrowsAsync<BadRequestException>(() =>
            sut.ChangePasswordAsync(user.Id, new ChangePasswordRequest("Wrong@1234", "NewStrong@Password1", "NewStrong@Password1")));
    }

    [Fact]
    public async Task ChangePasswordAsync_WeakOrMismatchingPassword_ThrowsBadRequest()
    {
        var user = CreateSampleUser(mustChangePassword: true);
        _authRepo.Setup(r => r.FindUserByIdWithRolesAsync(user.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _passwordHasher.Setup(h => h.Verify("Old@1234", user.PasswordHash)).Returns(true);

        var sut = CreateSut();
        _passwordValidator.Setup(v => v.Validate("12345678")).Returns((false, "Mật khẩu yếu"));

        await Assert.ThrowsAsync<BadRequestException>(() =>
            sut.ChangePasswordAsync(user.Id, new ChangePasswordRequest("Old@1234", "12345678", "12345678")));

        await Assert.ThrowsAsync<BadRequestException>(() =>
            sut.ChangePasswordAsync(user.Id, new ChangePasswordRequest("Old@1234", "NewStrong@Password1", "Different@Password1")));
    }
}
