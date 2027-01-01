using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Auth.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Features.Auth.Services;

public sealed class AuthService : IAuthService
{
    private const int RefreshTokenLifetimeDays = 7;
    private const int OtpExpiryMinutes = 5;
    private const int OtpMaxAttempts = 5;

    private readonly IAuthRepository _authRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IPasswordStrengthValidator _passwordStrengthValidator;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;
    private readonly IPermissionCacheInvalidator _permissionCacheInvalidator;
    private readonly IEmailOtpSender _emailOtpSender;

    public AuthService(
        IAuthRepository authRepository,
        IUnitOfWork unitOfWork,
        IPasswordHasher passwordHasher,
        IPasswordStrengthValidator passwordStrengthValidator,
        IJwtTokenGenerator jwtTokenGenerator,
        IPermissionCacheInvalidator permissionCacheInvalidator,
        IEmailOtpSender emailOtpSender)
    {
        _authRepository = authRepository;
        _unitOfWork = unitOfWork;
        _passwordHasher = passwordHasher;
        _passwordStrengthValidator = passwordStrengthValidator;
        _jwtTokenGenerator = jwtTokenGenerator;
        _permissionCacheInvalidator = permissionCacheInvalidator;
        _emailOtpSender = emailOtpSender;
    }

    public async Task<AuthTokenResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Identifier) || string.IsNullOrWhiteSpace(request.Password))
        {
            throw new BadRequestException("Vui lòng nhập đầy đủ Email/MSSV và mật khẩu.");
        }

        var user = await _authRepository.FindUserByIdentifierAsync(request.Identifier, cancellationToken);
        if (user is null)
        {
            throw new UnauthorizedException("Tài khoản hoặc mật khẩu không chính xác.");
        }

        if (!_passwordHasher.Verify(request.Password, user.PasswordHash))
        {
            throw new UnauthorizedException("Tài khoản hoặc mật khẩu không chính xác.");
        }

        if (user.IsLocked || user.IsDeleted)
        {
            throw new ForbiddenException("Tài khoản đã bị khóa hoặc vô hiệu hóa.");
        }

        return await IssueTokenPairAsync(user, cancellationToken);
    }

    public async Task<AuthTokenResponse> RefreshAsync(RefreshTokenRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.RefreshToken))
        {
            throw new BadRequestException("Refresh token là bắt buộc.");
        }

        var tokenHash = _jwtTokenGenerator.HashToken(request.RefreshToken);
        var storedToken = await _authRepository.FindRefreshTokenByHashAsync(tokenHash, cancellationToken);

        var now = DateTimeOffset.UtcNow;
        if (storedToken is null || storedToken.ExpiresAt <= now)
        {
            throw new UnauthorizedException("Phiên đăng nhập đã hết hạn hoặc không hợp lệ.");
        }

        if (storedToken.RevokedAt is not null)
        {
            // Possible refresh token reuse/theft: revoke all active sessions for this user
            await _authRepository.RevokeAllUserRefreshTokensAsync(storedToken.UserId, now, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            throw new UnauthorizedException("Phiên đăng nhập đã hết hạn hoặc không hợp lệ.");
        }

        var user = await _authRepository.FindUserByIdWithRolesAsync(storedToken.UserId, cancellationToken);
        if (user is null)
        {
            throw new UnauthorizedException("Phiên đăng nhập không hợp lệ.");
        }

        if (user.IsLocked || user.IsDeleted)
        {
            throw new ForbiddenException("Tài khoản đã bị khóa hoặc vô hiệu hóa.");
        }

        // Rotate refresh token
        storedToken.RevokedAt = now;
        return await IssueTokenPairAsync(user, cancellationToken);
    }

    public async Task LogoutAsync(Guid userId, LogoutRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.RefreshToken))
        {
            return;
        }

        var tokenHash = _jwtTokenGenerator.HashToken(request.RefreshToken);
        var storedToken = await _authRepository.FindRefreshTokenByHashAsync(tokenHash, cancellationToken);
        if (storedToken is not null && storedToken.UserId == userId && storedToken.RevokedAt is null)
        {
            storedToken.RevokedAt = DateTimeOffset.UtcNow;
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<ChangePasswordResponse> ChangePasswordAsync(
        Guid userId,
        ChangePasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.CurrentPassword) ||
            string.IsNullOrWhiteSpace(request.NewPassword) ||
            string.IsNullOrWhiteSpace(request.ConfirmNewPassword))
        {
            throw new BadRequestException("Vui lòng điền đầy đủ thông tin mật khẩu.");
        }

        if (!string.Equals(request.NewPassword, request.ConfirmNewPassword, StringComparison.Ordinal))
        {
            throw new BadRequestException("Mật khẩu mới và xác nhận mật khẩu không khớp.");
        }

        var user = await _authRepository.FindUserByIdWithRolesAsync(userId, cancellationToken);
        if (user is null)
        {
            throw new UnauthorizedException("Tài khoản không tồn tại.");
        }

        if (user.IsLocked || user.IsDeleted)
        {
            throw new ForbiddenException("Tài khoản đã bị khóa hoặc vô hiệu hóa.");
        }

        if (!_passwordHasher.Verify(request.CurrentPassword, user.PasswordHash))
        {
            throw new BadRequestException("Mật khẩu hiện tại không đúng.");
        }

        if (string.Equals(request.CurrentPassword, request.NewPassword, StringComparison.Ordinal))
        {
            throw new BadRequestException("Mật khẩu mới phải khác mật khẩu hiện tại.");
        }

        var (isStrong, strengthError) = _passwordStrengthValidator.Validate(request.NewPassword);
        if (!isStrong)
        {
            throw new BadRequestException(strengthError ?? "Mật khẩu mới không đủ mạnh.");
        }

        var now = DateTimeOffset.UtcNow;
        user.PasswordHash = _passwordHasher.Hash(request.NewPassword);
        user.MustChangePassword = false;

        await _authRepository.RevokeAllUserRefreshTokensAsync(user.Id, now, cancellationToken);

        var accessToken = _jwtTokenGenerator.GenerateAccessToken(user);
        var rawRefreshToken = _jwtTokenGenerator.GenerateRefreshToken();
        await _unitOfWork.Repository<RefreshToken>().AddAsync(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = _jwtTokenGenerator.HashToken(rawRefreshToken),
            ExpiresAt = now.AddDays(RefreshTokenLifetimeDays),
            CreatedAt = now
        }, cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        _permissionCacheInvalidator.InvalidateUser(user.Id);

        return new ChangePasswordResponse(
            "Đổi mật khẩu thành công.",
            accessToken.Token,
            rawRefreshToken,
            accessToken.ExpiresAtUtc,
            false);
    }

    public async Task<MessageResponse> SendForgotPasswordOtpAsync(
        ForgotPasswordOtpRequest request,
        CancellationToken cancellationToken = default)
    {
        var email = request.Email?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(email) || !MailAddress.TryCreate(email, out var parsed) || !parsed.Address.Contains('.'))
        {
            throw new BadRequestException("Địa chỉ email không hợp lệ.");
        }

        const string genericMessage = "Nếu email tồn tại trong hệ thống, mã OTP (hiệu lực 5 phút) đã được gửi.";

        var user = await _authRepository.FindUserByEmailAsync(email, cancellationToken);
        if (user is null || user.IsLocked || user.IsDeleted)
        {
            return new MessageResponse(genericMessage);
        }

        var now = DateTimeOffset.UtcNow;
        var otpCode = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");

        await _authRepository.InvalidateActiveOtpsAsync(user.Id, cancellationToken);
        await _unitOfWork.Repository<PasswordResetOtp>().AddAsync(new PasswordResetOtp
        {
            UserId = user.Id,
            OtpHash = _jwtTokenGenerator.HashToken(otpCode),
            ExpiresAt = now.AddMinutes(OtpExpiryMinutes),
            Attempts = 0,
            IsUsed = false,
            CreatedAt = now
        }, cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        await _emailOtpSender.SendPasswordResetOtpAsync(
            user.Email,
            user.FullName,
            otpCode,
            OtpExpiryMinutes,
            cancellationToken);

        return new MessageResponse(genericMessage);
    }

    public async Task<MessageResponse> ResetPasswordAsync(
        ResetPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        var email = request.Email?.Trim() ?? string.Empty;
        var otpCode = request.OtpCode?.Trim() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(otpCode))
        {
            throw new BadRequestException("Vui lòng nhập đầy đủ email và mã OTP.");
        }

        if (string.IsNullOrWhiteSpace(request.NewPassword) ||
            !string.Equals(request.NewPassword, request.ConfirmNewPassword, StringComparison.Ordinal))
        {
            throw new BadRequestException("Mật khẩu mới và xác nhận mật khẩu không khớp.");
        }

        var (isStrong, strengthError) = _passwordStrengthValidator.Validate(request.NewPassword);
        if (!isStrong)
        {
            throw new BadRequestException(strengthError ?? "Mật khẩu mới không đủ mạnh.");
        }

        var user = await _authRepository.FindUserByEmailAsync(email, cancellationToken);
        if (user is null || user.IsLocked || user.IsDeleted)
        {
            throw new BadRequestException("Mã OTP không hợp lệ hoặc đã hết hạn.");
        }

        var otp = await _authRepository.GetLatestActiveOtpAsync(user.Id, cancellationToken);
        var now = DateTimeOffset.UtcNow;
        if (otp is null || otp.IsUsed || otp.Attempts >= OtpMaxAttempts)
        {
            throw new BadRequestException("Mã OTP không hợp lệ hoặc đã hết hạn.");
        }

        if (otp.ExpiresAt <= now)
        {
            otp.IsUsed = true;
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            throw new BadRequestException("Mã OTP không hợp lệ hoặc đã hết hạn.");
        }

        var expectedHashBytes = Encoding.UTF8.GetBytes(otp.OtpHash);
        var actualHashBytes = Encoding.UTF8.GetBytes(_jwtTokenGenerator.HashToken(otpCode));
        var isMatch = expectedHashBytes.Length == actualHashBytes.Length
                      && CryptographicOperations.FixedTimeEquals(expectedHashBytes, actualHashBytes);

        if (!isMatch)
        {
            otp.Attempts++;
            if (otp.Attempts >= OtpMaxAttempts)
            {
                otp.IsUsed = true;
            }

            await _unitOfWork.SaveChangesAsync(cancellationToken);
            throw new BadRequestException("Mã OTP không hợp lệ hoặc đã hết hạn.");
        }

        otp.IsUsed = true;
        user.PasswordHash = _passwordHasher.Hash(request.NewPassword);
        user.MustChangePassword = false;

        await _authRepository.RevokeAllUserRefreshTokensAsync(user.Id, now, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        _permissionCacheInvalidator.InvalidateUser(user.Id);

        return new MessageResponse("Đặt lại mật khẩu thành công.");
    }

    public async Task<AuthUserDto> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _authRepository.FindUserByIdWithRolesAsync(userId, cancellationToken);
        if (user is null)
        {
            throw new UnauthorizedException("Tài khoản không tồn tại.");
        }

        if (user.IsLocked || user.IsDeleted)
        {
            throw new ForbiddenException("Tài khoản đã bị khóa hoặc vô hiệu hóa.");
        }

        return MapUserDto(user);
    }

    private async Task<AuthTokenResponse> IssueTokenPairAsync(User user, CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        var accessToken = _jwtTokenGenerator.GenerateAccessToken(user);
        var rawRefreshToken = _jwtTokenGenerator.GenerateRefreshToken();

        await _unitOfWork.Repository<RefreshToken>().AddAsync(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = _jwtTokenGenerator.HashToken(rawRefreshToken),
            ExpiresAt = now.AddDays(RefreshTokenLifetimeDays),
            CreatedAt = now
        }, cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new AuthTokenResponse(
            accessToken.Token,
            rawRefreshToken,
            accessToken.ExpiresAtUtc,
            user.MustChangePassword,
            MapUserDto(user));
    }

    private static AuthUserDto MapUserDto(User user)
    {
        var roles = user.UserRoles
            .Where(ur => ur.Role is not null)
            .Select(ur => ur.Role.Code)
            .Distinct(StringComparer.Ordinal)
            .OrderBy(c => c, StringComparer.Ordinal)
            .ToArray();

        var permissions = user.UserRoles
            .Where(ur => ur.Role is not null)
            .SelectMany(ur => ur.Role.RolePermissions)
            .Where(rp => rp.Permission is not null)
            .Select(rp => rp.Permission.Code)
            .Distinct(StringComparer.Ordinal)
            .OrderBy(c => c, StringComparer.Ordinal)
            .ToArray();

        return new AuthUserDto(
            user.Id,
            user.StudentCode,
            user.Email,
            user.FullName,
            user.AvatarUrl,
            user.MustChangePassword,
            roles,
            permissions);
    }
}
