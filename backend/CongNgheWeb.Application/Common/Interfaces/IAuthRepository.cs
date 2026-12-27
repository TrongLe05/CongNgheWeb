using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Common.Interfaces;

public interface IAuthRepository
{
    Task<User?> FindUserByIdentifierAsync(string identifier, CancellationToken cancellationToken = default);
    Task<User?> FindUserByIdWithRolesAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<User?> FindUserByEmailAsync(string email, CancellationToken cancellationToken = default);
    Task<RefreshToken?> FindRefreshTokenByHashAsync(string tokenHash, CancellationToken cancellationToken = default);
    Task RevokeAllUserRefreshTokensAsync(Guid userId, DateTimeOffset revokedAt, CancellationToken cancellationToken = default);
    Task<PasswordResetOtp?> GetLatestActiveOtpAsync(Guid userId, CancellationToken cancellationToken = default);
    Task InvalidateActiveOtpsAsync(Guid userId, CancellationToken cancellationToken = default);
}
