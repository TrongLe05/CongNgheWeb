using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Common.Interfaces;

public interface IPasswordHasher
{
    string Hash(string plainText);
    bool Verify(string plainText, string hash);
}

public interface IPasswordStrengthValidator
{
    (bool IsValid, string? ErrorMessage) Validate(string password);
}

public sealed record GeneratedAccessToken(string Token, DateTimeOffset ExpiresAtUtc);

public interface IJwtTokenGenerator
{
    GeneratedAccessToken GenerateAccessToken(User user);
    string GenerateRefreshToken();
    string HashToken(string rawToken);
}

public interface IEmailOtpSender
{
    Task SendPasswordResetOtpAsync(string recipientEmail, string fullName, string otpCode, int expiresMinutes, CancellationToken cancellationToken = default);
}
