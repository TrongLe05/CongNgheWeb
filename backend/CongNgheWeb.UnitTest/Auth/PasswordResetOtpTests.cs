using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Auth.DTOs;
using CongNgheWeb.Application.Features.Auth.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Auth;

public class PasswordResetOtpTests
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

    private static User CreateUser() => new()
    {
        Id = Guid.NewGuid(),
        Email = "sv@dthu.edu.vn",
        FullName = "Nguyễn Văn A",
        PasswordHash = "old-hash",
        MustChangePassword = true,
        IsLocked = false,
        IsDeleted = false
    };

    [Fact]
    public async Task SendForgotPasswordOtpAsync_InvalidEmail_ThrowsBadRequest()
    {
        var sut = CreateSut();
        await Assert.ThrowsAsync<BadRequestException>(() =>
            sut.SendForgotPasswordOtpAsync(new ForgotPasswordOtpRequest("not-an-email")));
    }

    [Fact]
    public async Task SendForgotPasswordOtpAsync_UnknownEmail_ReturnsGenericMessageWithoutSending()
    {
        _authRepo.Setup(r => r.FindUserByEmailAsync("unknown@dthu.edu.vn", It.IsAny<CancellationToken>()))
            .ReturnsAsync((User?)null);

        var sut = CreateSut();
        var result = await sut.SendForgotPasswordOtpAsync(new ForgotPasswordOtpRequest("unknown@dthu.edu.vn"));

        Assert.False(string.IsNullOrWhiteSpace(result.Message));
        _emailSender.Verify(e => e.SendPasswordResetOtpAsync(
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<int>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task SendForgotPasswordOtpAsync_ValidEmail_Creates5MinOtpAndSendsEmail()
    {
        var user = CreateUser();
        _authRepo.Setup(r => r.FindUserByEmailAsync(user.Email, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);

        PasswordResetOtp? savedOtp = null;
        _otpRepo.Setup(r => r.AddAsync(It.IsAny<PasswordResetOtp>(), It.IsAny<CancellationToken>()))
            .Callback<PasswordResetOtp, CancellationToken>((o, _) => savedOtp = o)
            .Returns(Task.CompletedTask);

        string? sentCode = null;
        _emailSender.Setup(e => e.SendPasswordResetOtpAsync(
                user.Email, user.FullName, It.IsAny<string>(), 5, It.IsAny<CancellationToken>()))
            .Callback<string, string, string, int, CancellationToken>((_, _, code, _, _) => sentCode = code)
            .Returns(Task.CompletedTask);

        var sut = CreateSut();
        var before = DateTimeOffset.UtcNow;
        var result = await sut.SendForgotPasswordOtpAsync(new ForgotPasswordOtpRequest(user.Email));

        Assert.False(string.IsNullOrWhiteSpace(result.Message));
        Assert.NotNull(savedOtp);
        Assert.NotNull(sentCode);
        Assert.Equal(6, sentCode!.Length);
        Assert.True(sentCode.All(char.IsDigit));
        Assert.Equal($"hash:{sentCode}", savedOtp!.OtpHash);
        Assert.InRange(savedOtp.ExpiresAt, before.AddMinutes(4.9), before.AddMinutes(5.2));
        _authRepo.Verify(r => r.InvalidateActiveOtpsAsync(user.Id, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task ResetPasswordAsync_ValidOtp_ResetsPasswordMarksUsedAndRevokesRefreshTokens()
    {
        var user = CreateUser();
        var otp = new PasswordResetOtp
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            OtpHash = "hash:482910",
            ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(4),
            Attempts = 0,
            IsUsed = false
        };

        _authRepo.Setup(r => r.FindUserByEmailAsync(user.Email, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _authRepo.Setup(r => r.GetLatestActiveOtpAsync(user.Id, It.IsAny<CancellationToken>())).ReturnsAsync(otp);
        _passwordHasher.Setup(h => h.Hash("NewStrong@Password1")).Returns("bcrypt-new-hash");

        var sut = CreateSut();
        var result = await sut.ResetPasswordAsync(new ResetPasswordRequest(
            user.Email, "482910", "NewStrong@Password1", "NewStrong@Password1"));

        Assert.False(string.IsNullOrWhiteSpace(result.Message));
        Assert.True(otp.IsUsed);
        Assert.Equal("bcrypt-new-hash", user.PasswordHash);
        Assert.False(user.MustChangePassword);
        _authRepo.Verify(r => r.RevokeAllUserRefreshTokensAsync(user.Id, It.IsAny<DateTimeOffset>(), It.IsAny<CancellationToken>()), Times.Once);
        _cacheInvalidator.Verify(c => c.InvalidateUser(user.Id), Times.Once);
    }

    [Fact]
    public async Task ResetPasswordAsync_ExpiredOtp_ThrowsBadRequestAndMarksUsed()
    {
        var user = CreateUser();
        var expiredOtp = new PasswordResetOtp
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            OtpHash = "hash:482910",
            ExpiresAt = DateTimeOffset.UtcNow.AddSeconds(-5),
            Attempts = 0,
            IsUsed = false
        };

        _authRepo.Setup(r => r.FindUserByEmailAsync(user.Email, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _authRepo.Setup(r => r.GetLatestActiveOtpAsync(user.Id, It.IsAny<CancellationToken>())).ReturnsAsync(expiredOtp);

        var sut = CreateSut();
        await Assert.ThrowsAsync<BadRequestException>(() => sut.ResetPasswordAsync(
            new ResetPasswordRequest(user.Email, "482910", "NewStrong@Password1", "NewStrong@Password1")));
        Assert.True(expiredOtp.IsUsed);
    }

    [Fact]
    public async Task ResetPasswordAsync_WrongOtpFiveTimes_InvalidatesOtp()
    {
        var user = CreateUser();
        var otp = new PasswordResetOtp
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            OtpHash = "hash:482910",
            ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(4),
            Attempts = 4,
            IsUsed = false
        };

        _authRepo.Setup(r => r.FindUserByEmailAsync(user.Email, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _authRepo.Setup(r => r.GetLatestActiveOtpAsync(user.Id, It.IsAny<CancellationToken>())).ReturnsAsync(otp);

        var sut = CreateSut();
        await Assert.ThrowsAsync<BadRequestException>(() => sut.ResetPasswordAsync(
            new ResetPasswordRequest(user.Email, "000000", "NewStrong@Password1", "NewStrong@Password1")));

        Assert.Equal(5, otp.Attempts);
        Assert.True(otp.IsUsed);
    }

    [Fact]
    public async Task ResetPasswordAsync_AlreadyUsedOrMaxAttemptsOtp_ThrowsBadRequest()
    {
        var user = CreateUser();
        var usedOtp = new PasswordResetOtp
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            OtpHash = "hash:482910",
            ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(4),
            Attempts = 0,
            IsUsed = true
        };

        _authRepo.Setup(r => r.FindUserByEmailAsync(user.Email, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _authRepo.Setup(r => r.GetLatestActiveOtpAsync(user.Id, It.IsAny<CancellationToken>())).ReturnsAsync(usedOtp);

        var sut = CreateSut();
        await Assert.ThrowsAsync<BadRequestException>(() => sut.ResetPasswordAsync(
            new ResetPasswordRequest(user.Email, "482910", "NewStrong@Password1", "NewStrong@Password1")));
    }
}
