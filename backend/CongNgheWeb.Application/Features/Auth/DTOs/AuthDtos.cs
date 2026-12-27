namespace CongNgheWeb.Application.Features.Auth.DTOs;

public sealed record LoginRequest(string Identifier, string Password);

public sealed record AuthUserDto(
    Guid Id,
    string? StudentCode,
    string Email,
    string FullName,
    string? AvatarUrl,
    bool MustChangePassword,
    IReadOnlyList<string> Roles,
    IReadOnlyList<string> Permissions);

public sealed record AuthTokenResponse(
    string AccessToken,
    string RefreshToken,
    DateTimeOffset ExpiresAtUtc,
    bool MustChangePassword,
    AuthUserDto User);

public sealed record RefreshTokenRequest(string RefreshToken);

public sealed record LogoutRequest(string RefreshToken);

public sealed record ChangePasswordRequest(
    string CurrentPassword,
    string NewPassword,
    string ConfirmNewPassword);

public sealed record ChangePasswordResponse(
    string Message,
    string AccessToken,
    string RefreshToken,
    DateTimeOffset ExpiresAtUtc,
    bool MustChangePassword);

public sealed record ForgotPasswordOtpRequest(string Email);

public sealed record ResetPasswordRequest(
    string Email,
    string OtpCode,
    string NewPassword,
    string ConfirmNewPassword);

public sealed record MessageResponse(string Message);
