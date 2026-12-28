using CongNgheWeb.Application.Features.Audit.Services;

namespace CongNgheWeb.Application.Common.Interfaces;

public interface IAuditQueryRepository
{
    Task<(IReadOnlyList<AuditLogDto> Items, int TotalCount)> GetPagedAsync(
        Guid? actorId,
        string? entityName,
        string? action,
        DateTimeOffset? fromUtc,
        DateTimeOffset? toUtc,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);
}
