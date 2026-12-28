using CongNgheWeb.Application.Common.Models;

namespace CongNgheWeb.Application.Features.Audit.Services;

public sealed record AuditLogDto(
    Guid Id,
    Guid? ActorId,
    string? ActorName,
    string Action,
    string EntityName,
    string? EntityId,
    string? BeforeData,
    string? AfterData,
    string? IpAddress,
    DateTimeOffset CreatedAt);

public sealed record AuditLogQueryFilter(
    Guid? ActorId = null,
    string? EntityName = null,
    string? Action = null,
    DateTimeOffset? FromUtc = null,
    DateTimeOffset? ToUtc = null,
    string? SortBy = "createdAt",
    string? SortOrder = "desc",
    int Page = 1,
    int PageSize = 20);

public interface IAuditQueryService
{
    Task<PagedResult<AuditLogDto>> GetAuditLogsAsync(
        AuditLogQueryFilter filter,
        CancellationToken cancellationToken = default);
}
