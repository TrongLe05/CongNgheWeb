using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;

namespace CongNgheWeb.Application.Features.Audit.Services;

public sealed class AuditQueryService : IAuditQueryService
{
    private readonly IAuditQueryRepository _repository;

    public AuditQueryService(IAuditQueryRepository repository)
    {
        _repository = repository;
    }

    public async Task<PagedResult<AuditLogDto>> GetAuditLogsAsync(
        AuditLogQueryFilter filter,
        CancellationToken cancellationToken = default)
    {
        var page = filter.Page < 1 ? 1 : filter.Page;
        var pageSize = filter.PageSize is < 1 or > 100 ? 20 : filter.PageSize;

        var (items, totalCount) = await _repository.GetPagedAsync(
            filter.ActorId,
            string.IsNullOrWhiteSpace(filter.EntityName) ? null : filter.EntityName.Trim(),
            string.IsNullOrWhiteSpace(filter.Action) ? null : filter.Action.Trim(),
            filter.FromUtc,
            filter.ToUtc,
            filter.SortBy,
            filter.SortOrder,
            page,
            pageSize,
            cancellationToken);

        return new PagedResult<AuditLogDto>(items, page, pageSize, totalCount);
    }
}
