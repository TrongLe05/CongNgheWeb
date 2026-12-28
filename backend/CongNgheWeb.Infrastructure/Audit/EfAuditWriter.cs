using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Domain.Entities;
using CongNgheWeb.Infrastructure.Persistence;

namespace CongNgheWeb.Infrastructure.Audit;

public static class AuditPayloadSanitizer
{
    private static readonly string[] SensitiveSubstrings =
    [
        "password",
        "otp",
        "token",
        "secret",
        "apikey",
        "api_key",
        "privatekey",
        "private_key"
    ];

    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        WriteIndented = false
    };

    public static string? SanitizeToJson(object? data)
    {
        if (data is null)
        {
            return null;
        }

        JsonNode? node;
        if (data is string rawJson)
        {
            try
            {
                node = JsonNode.Parse(rawJson);
            }
            catch
            {
                return JsonSerializer.Serialize(new { value = rawJson }, SerializerOptions);
            }
        }
        else
        {
            node = JsonSerializer.SerializeToNode(data, SerializerOptions);
        }

        if (node is null)
        {
            return null;
        }

        SanitizeNode(node);
        return node.ToJsonString(SerializerOptions);
    }

    private static void SanitizeNode(JsonNode node)
    {
        if (node is JsonObject obj)
        {
            var keysToRemove = obj
                .Select(kv => kv.Key)
                .Where(IsSensitiveKey)
                .ToList();

            foreach (var key in keysToRemove)
            {
                obj.Remove(key);
            }

            foreach (var kv in obj)
            {
                if (kv.Value is not null)
                {
                    SanitizeNode(kv.Value);
                }
            }
        }
        else if (node is JsonArray arr)
        {
            foreach (var item in arr)
            {
                if (item is not null)
                {
                    SanitizeNode(item);
                }
            }
        }
    }

    private static bool IsSensitiveKey(string key)
    {
        var lower = key.Trim().ToLowerInvariant();
        return SensitiveSubstrings.Any(s => lower.Contains(s, StringComparison.Ordinal));
    }
}

public sealed class EfAuditWriter : IAuditWriter
{
    private readonly AppDbContext _dbContext;

    public EfAuditWriter(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task WriteAsync(
        Guid? actorId,
        string action,
        string entityName,
        string? entityId,
        object? beforeData = null,
        object? afterData = null,
        string? ipAddress = null,
        CancellationToken cancellationToken = default)
    {
        var log = new AuditLog
        {
            ActorId = actorId,
            Action = action.Trim(),
            EntityName = entityName.Trim(),
            EntityId = entityId?.Trim(),
            BeforeData = AuditPayloadSanitizer.SanitizeToJson(beforeData),
            AfterData = AuditPayloadSanitizer.SanitizeToJson(afterData),
            IpAddress = ipAddress?.Trim(),
            CreatedAt = DateTimeOffset.UtcNow
        };

        await _dbContext.AuditLogs.AddAsync(log, cancellationToken);
        await _dbContext.SaveChangesAsync(cancellationToken);
    }
}
