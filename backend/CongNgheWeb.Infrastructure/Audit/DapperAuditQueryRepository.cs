using System.Text;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Audit.Services;
using Dapper;

namespace CongNgheWeb.Infrastructure.Audit;

public sealed class DapperAuditQueryRepository : IAuditQueryRepository
{
    private readonly IDbConnectionFactory _connectionFactory;

    public DapperAuditQueryRepository(IDbConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    public async Task<(IReadOnlyList<AuditLogDto> Items, int TotalCount)> GetPagedAsync(
        Guid? actorId,
        string? entityName,
        string? action,
        DateTimeOffset? fromUtc,
        DateTimeOffset? toUtc,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var where = new StringBuilder("WHERE 1=1");
        var parameters = new DynamicParameters();

        if (actorId.HasValue)
        {
            where.Append(" AND a.actor_id = @ActorId");
            parameters.Add("ActorId", actorId.Value);
        }

        if (!string.IsNullOrWhiteSpace(entityName))
        {
            where.Append(" AND LOWER(a.entity_name) = LOWER(@EntityName)");
            parameters.Add("EntityName", entityName);
        }

        if (!string.IsNullOrWhiteSpace(action))
        {
            where.Append(" AND LOWER(a.action) LIKE LOWER(@ActionPattern)");
            parameters.Add("ActionPattern", $"%{action}%");
        }

        if (fromUtc.HasValue)
        {
            where.Append(" AND a.created_at >= @FromUtc");
            parameters.Add("FromUtc", fromUtc.Value);
        }

        if (toUtc.HasValue)
        {
            where.Append(" AND a.created_at <= @ToUtc");
            parameters.Add("ToUtc", toUtc.Value);
        }

        var orderColumn = (sortBy?.Trim().ToLowerInvariant()) switch
        {
            "action" => "a.action",
            "entityname" => "a.entity_name",
            _ => "a.created_at"
        };
        var direction = string.Equals(sortOrder, "asc", StringComparison.OrdinalIgnoreCase) ? "ASC" : "DESC";

        parameters.Add("Limit", pageSize);
        parameters.Add("Offset", (page - 1) * pageSize);

        var countSql = $"SELECT COUNT(*) FROM audit_logs a {where};";
        var dataSql = $@"
            SELECT
                a.id AS Id,
                a.actor_id AS ActorId,
                u.full_name AS ActorName,
                a.action AS Action,
                a.entity_name AS EntityName,
                a.entity_id AS EntityId,
                a.before_data::text AS BeforeData,
                a.after_data::text AS AfterData,
                a.ip_address AS IpAddress,
                a.created_at AS CreatedAt
            FROM audit_logs a
            LEFT JOIN users u ON u.id = a.actor_id
            {where}
            ORDER BY {orderColumn} {direction}
            LIMIT @Limit OFFSET @Offset;";

        using var conn = await _connectionFactory.CreateConnectionAsync(cancellationToken);
        var totalCount = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken));

        var rows = await conn.QueryAsync<AuditLogRow>(
            new CommandDefinition(dataSql, parameters, cancellationToken: cancellationToken));

        var items = rows.Select(r => new AuditLogDto(
            r.Id,
            r.ActorId,
            r.ActorName,
            r.Action,
            r.EntityName,
            r.EntityId,
            r.BeforeData,
            r.AfterData,
            r.IpAddress,
            new DateTimeOffset(DateTime.SpecifyKind(r.CreatedAt, DateTimeKind.Utc)))).ToList();

        return (items, totalCount);
    }

    private sealed class AuditLogRow
    {
        public Guid Id { get; set; }
        public Guid? ActorId { get; set; }
        public string? ActorName { get; set; }
        public string Action { get; set; } = string.Empty;
        public string EntityName { get; set; } = string.Empty;
        public string? EntityId { get; set; }
        public string? BeforeData { get; set; }
        public string? AfterData { get; set; }
        public string? IpAddress { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
