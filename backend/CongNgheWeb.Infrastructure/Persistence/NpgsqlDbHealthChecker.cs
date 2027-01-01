using CongNgheWeb.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace CongNgheWeb.Infrastructure.Persistence;

public sealed class NpgsqlDbHealthChecker : IDbHealthChecker
{
    private readonly string? _connectionString;
    private readonly ILogger<NpgsqlDbHealthChecker> _logger;

    public NpgsqlDbHealthChecker(IConfiguration configuration, ILogger<NpgsqlDbHealthChecker> logger)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection");
        _logger = logger;
    }

    public async Task<bool> CanConnectAsync(CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            _logger.LogWarning("Health check failed: ConnectionStrings:DefaultConnection is not configured.");
            return false;
        }

        try
        {
            await using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync(cancellationToken);
            await using var command = new NpgsqlCommand("SELECT 1;", connection);
            await command.ExecuteScalarAsync(cancellationToken);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Health check failed: Unable to connect to PostgreSQL database.");
            return false;
        }
    }
}
