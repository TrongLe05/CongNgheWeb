using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace CongNgheWeb.Infrastructure.Persistence;

public sealed class AttendanceRepository : IAttendanceRepository
{
    private readonly AppDbContext _dbContext;

    public AttendanceRepository(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public Task<Activity?> GetActivityByIdAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        return _dbContext.Activities.FirstOrDefaultAsync(a => a.Id == activityId, cancellationToken);
    }

    public async Task<IReadOnlyList<AttendanceSession>> GetSessionsByActivityAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        return await _dbContext.AttendanceSessions
            .Where(s => s.ActivityId == activityId)
            .OrderByDescending(s => s.OpenedAt)
            .ToListAsync(cancellationToken);
    }

    public Task<AttendanceSession?> GetSessionWithActivityAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        return _dbContext.AttendanceSessions
            .Include(s => s.Activity)
            .FirstOrDefaultAsync(s => s.Id == sessionId, cancellationToken);
    }

    public async Task AddSessionAsync(AttendanceSession session, CancellationToken cancellationToken = default)
    {
        await _dbContext.AttendanceSessions.AddAsync(session, cancellationToken);
    }

    public Task<ActivityRegistration?> GetRegistrationAsync(Guid activityId, Guid userId, CancellationToken cancellationToken = default)
    {
        return _dbContext.ActivityRegistrations
            .FirstOrDefaultAsync(r => r.ActivityId == activityId && r.UserId == userId, cancellationToken);
    }

    public async Task<IReadOnlyList<Guid>> GetRegisteredUserIdsAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        return await _dbContext.ActivityRegistrations
            .AsNoTracking()
            .Where(r => r.ActivityId == activityId && r.Status == "REGISTERED")
            .Select(r => r.UserId)
            .Distinct()
            .ToListAsync(cancellationToken);
    }

    public Task<AttendanceRecord?> GetRecordByIdWithActivityAsync(Guid recordId, CancellationToken cancellationToken = default)
    {
        return _dbContext.AttendanceRecords
            .Include(r => r.Activity)
            .Include(r => r.User)
            .FirstOrDefaultAsync(r => r.Id == recordId, cancellationToken);
    }

    public Task<AttendanceRecord?> GetRecordBySessionAndUserAsync(Guid sessionId, Guid userId, CancellationToken cancellationToken = default)
    {
        return _dbContext.AttendanceRecords
            .FirstOrDefaultAsync(r => r.SessionId == sessionId && r.UserId == userId, cancellationToken);
    }

    public async Task<IReadOnlyList<AttendanceRecord>> GetRecordsBySessionAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        return await _dbContext.AttendanceRecords
            .Where(r => r.SessionId == sessionId)
            .ToListAsync(cancellationToken);
    }

    public async Task AddRecordAsync(AttendanceRecord record, CancellationToken cancellationToken = default)
    {
        await _dbContext.AttendanceRecords.AddAsync(record, cancellationToken);
    }

    public async Task<(IReadOnlyList<AttendanceRecord> Items, int TotalCount)> GetPagedRecordsAsync(
        Guid activityId,
        string? status,
        string? search,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _dbContext.AttendanceRecords
            .AsNoTracking()
            .Include(r => r.User)
            .Where(r => r.ActivityId == activityId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalizedStatus = status.Trim().ToUpperInvariant();
            query = query.Where(r => r.Status == normalizedStatus);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(r =>
                r.User.FullName.ToLower().Contains(term) ||
                (r.User.StudentCode != null && r.User.StudentCode.ToLower().Contains(term)));
        }

        var isAsc = string.Equals(sortOrder, "asc", StringComparison.OrdinalIgnoreCase);
        query = (sortBy?.Trim().ToLowerInvariant()) switch
        {
            "distancetovenue" => isAsc ? query.OrderBy(r => r.DistanceToVenueM) : query.OrderByDescending(r => r.DistanceToVenueM),
            "distancetocluster" => isAsc ? query.OrderBy(r => r.DistanceToClusterM) : query.OrderByDescending(r => r.DistanceToClusterM),
            "status" => isAsc ? query.OrderBy(r => r.Status) : query.OrderByDescending(r => r.Status),
            _ => isAsc ? query.OrderBy(r => r.CheckedAt) : query.OrderByDescending(r => r.CheckedAt)
        };

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public Task<AttendanceAppeal?> GetAppealWithDetailsAsync(Guid appealId, CancellationToken cancellationToken = default)
    {
        return _dbContext.AttendanceAppeals
            .Include(a => a.Activity)
            .Include(a => a.User)
            .Include(a => a.AttendanceRecord)
            .FirstOrDefaultAsync(a => a.Id == appealId, cancellationToken);
    }

    public async Task AddAppealAsync(AttendanceAppeal appeal, CancellationToken cancellationToken = default)
    {
        await _dbContext.AttendanceAppeals.AddAsync(appeal, cancellationToken);
    }

    public async Task<(IReadOnlyList<AttendanceAppeal> Items, int TotalCount)> GetPagedAppealsAsync(
        Guid activityId,
        string? status,
        string? search,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _dbContext.AttendanceAppeals
            .AsNoTracking()
            .Include(a => a.User)
            .Where(a => a.ActivityId == activityId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalizedStatus = status.Trim().ToUpperInvariant();
            query = query.Where(a => a.Status == normalizedStatus);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(a =>
                a.User.FullName.ToLower().Contains(term) ||
                (a.User.StudentCode != null && a.User.StudentCode.ToLower().Contains(term)) ||
                a.Reason.ToLower().Contains(term));
        }

        var isAsc = string.Equals(sortOrder, "asc", StringComparison.OrdinalIgnoreCase);
        query = (sortBy?.Trim().ToLowerInvariant()) switch
        {
            "status" => isAsc ? query.OrderBy(a => a.Status) : query.OrderByDescending(a => a.Status),
            _ => isAsc ? query.OrderBy(a => a.CreatedAt) : query.OrderByDescending(a => a.CreatedAt)
        };

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public Task<bool> HasCreditLedgerEntryAsync(Guid userId, Guid activityId, CancellationToken cancellationToken = default)
    {
        return _dbContext.SocialWorkLedgers.AnyAsync(
            l => l.UserId == userId &&
                 l.ActivityId == activityId &&
                 (l.EntryType == "ACTIVITY_COMPLETED" || l.EntryType == "APPEAL_APPROVED"),
            cancellationToken);
    }

    public Task<bool> HasAbsentWarningLedgerEntryAsync(Guid userId, Guid activityId, CancellationToken cancellationToken = default)
    {
        return _dbContext.SocialWorkLedgers.AnyAsync(
            l => l.UserId == userId &&
                 l.ActivityId == activityId &&
                 l.EntryType == "ABSENT_WARNING",
            cancellationToken);
    }

    public async Task<IReadOnlyList<SocialWorkLedger>> GetActiveAbsentWarningsAsync(Guid userId, Guid activityId, CancellationToken cancellationToken = default)
    {
        return await _dbContext.SocialWorkLedgers
            .Where(l => l.UserId == userId &&
                        l.ActivityId == activityId &&
                        l.EntryType == "ABSENT_WARNING" &&
                        !l.IsRevoked)
            .ToListAsync(cancellationToken);
    }

    public async Task AddLedgerEntryAsync(SocialWorkLedger entry, CancellationToken cancellationToken = default)
    {
        await _dbContext.SocialWorkLedgers.AddAsync(entry, cancellationToken);
    }

    public async Task<IReadOnlyList<Activity>> GetEndedActivitiesForSettlementAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        return await _dbContext.Activities
            .AsSplitQuery()
            .Include(a => a.AttendanceSessions)
            .Include(a => a.Registrations)
            .Include(a => a.AttendanceRecords)
            .Where(a => !a.IsArchived &&
                        a.EndTime <= nowUtc &&
                        a.Status != "DRAFT" &&
                        a.Status != "PENDING" &&
                        a.Status != "REJECTED" &&
                        a.Status != "CANCELLED" &&
                        a.Registrations.Any(r => r.Status == "REGISTERED"))
            .ToListAsync(cancellationToken);
    }
}
