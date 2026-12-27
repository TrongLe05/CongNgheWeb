using System.Collections.Concurrent;
using CongNgheWeb.Application.Common.Interfaces;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;

namespace CongNgheWeb.API.Authorization;

public interface IUserAccessCacheService : IPermissionCacheInvalidator
{
    Task<UserAccessSnapshot?> GetUserAccessAsync(Guid userId, CancellationToken cancellationToken = default);
}

public sealed class UserAccessCacheService : IUserAccessCacheService
{
    public const string HttpContextItemKey = "__UserAccessSnapshot";
    private static readonly TimeSpan CacheTtl = TimeSpan.FromMinutes(2);

    private readonly IMemoryCache _cache;
    private readonly IServiceScopeFactory? _scopeFactory;
    private readonly IUserAccessProvider? _directProvider;
    private readonly ConcurrentDictionary<Guid, long> _userVersions = new();
    private long _generation;

    public UserAccessCacheService(IMemoryCache cache, IServiceScopeFactory scopeFactory)
    {
        _cache = cache;
        _scopeFactory = scopeFactory;
    }

    public UserAccessCacheService(IMemoryCache cache, IUserAccessProvider directProvider)
    {
        _cache = cache;
        _directProvider = directProvider;
    }

    public async Task<UserAccessSnapshot?> GetUserAccessAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var genBefore = Interlocked.Read(ref _generation);
        var verBefore = _userVersions.GetOrAdd(userId, 0);
        var key = BuildCacheKey(genBefore, verBefore, userId);

        if (_cache.TryGetValue(key, out UserAccessSnapshot? cached))
        {
            return cached;
        }

        UserAccessSnapshot? snapshot;
        if (_directProvider is not null)
        {
            snapshot = await _directProvider.GetSnapshotAsync(userId, cancellationToken);
        }
        else
        {
            using var scope = _scopeFactory!.CreateScope();
            var provider = scope.ServiceProvider.GetRequiredService<IUserAccessProvider>();
            snapshot = await provider.GetSnapshotAsync(userId, cancellationToken);
        }

        // Only populate cache if no invalidation occurred while fetching from DB
        if (snapshot is not null &&
            Interlocked.Read(ref _generation) == genBefore &&
            _userVersions.GetOrAdd(userId, 0) == verBefore)
        {
            _cache.Set(key, snapshot, new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = CacheTtl
            });
        }

        return snapshot;
    }

    public void InvalidateUser(Guid userId)
    {
        var gen = Interlocked.Read(ref _generation);
        var oldVer = _userVersions.GetOrAdd(userId, 0);
        _userVersions.AddOrUpdate(userId, 1, (_, v) => v + 1);
        _cache.Remove(BuildCacheKey(gen, oldVer, userId));
    }

    public void InvalidateUsers(IEnumerable<Guid> userIds)
    {
        foreach (var id in userIds)
        {
            InvalidateUser(id);
        }
    }

    public void InvalidateAll()
    {
        Interlocked.Increment(ref _generation);
    }

    private static string BuildCacheKey(long gen, long userVer, Guid userId)
        => $"user_access:{gen}:{userVer}:{userId:N}";
}
