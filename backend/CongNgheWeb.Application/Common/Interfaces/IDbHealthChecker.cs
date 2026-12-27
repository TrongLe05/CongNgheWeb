namespace CongNgheWeb.Application.Common.Interfaces;

public interface IDbHealthChecker
{
    Task<bool> CanConnectAsync(CancellationToken cancellationToken = default);
}
