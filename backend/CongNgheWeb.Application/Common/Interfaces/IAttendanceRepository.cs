using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Common.Interfaces;

public interface IAttendanceRepository
{
    Task<Activity?> GetActivityByIdAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AttendanceSession>> GetSessionsByActivityAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<AttendanceSession?> GetSessionWithActivityAsync(Guid sessionId, CancellationToken cancellationToken = default);
    Task AddSessionAsync(AttendanceSession session, CancellationToken cancellationToken = default);

    Task<ActivityRegistration?> GetRegistrationAsync(Guid activityId, Guid userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Guid>> GetRegisteredUserIdsAsync(Guid activityId, CancellationToken cancellationToken = default);

    Task<AttendanceRecord?> GetRecordByIdWithActivityAsync(Guid recordId, CancellationToken cancellationToken = default);
    Task<AttendanceRecord?> GetRecordBySessionAndUserAsync(Guid sessionId, Guid userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AttendanceRecord>> GetRecordsBySessionAsync(Guid sessionId, CancellationToken cancellationToken = default);
    Task AddRecordAsync(AttendanceRecord record, CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<AttendanceRecord> Items, int TotalCount)> GetPagedRecordsAsync(
        Guid activityId,
        string? status,
        string? search,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<AttendanceAppeal?> GetAppealWithDetailsAsync(Guid appealId, CancellationToken cancellationToken = default);
    Task AddAppealAsync(AttendanceAppeal appeal, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<AttendanceAppeal> Items, int TotalCount)> GetPagedAppealsAsync(
        Guid activityId,
        string? status,
        string? search,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<bool> HasCreditLedgerEntryAsync(Guid userId, Guid activityId, CancellationToken cancellationToken = default);
    Task<bool> HasAbsentWarningLedgerEntryAsync(Guid userId, Guid activityId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SocialWorkLedger>> GetActiveAbsentWarningsAsync(Guid userId, Guid activityId, CancellationToken cancellationToken = default);
    Task AddLedgerEntryAsync(SocialWorkLedger entry, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Activity>> GetEndedActivitiesForSettlementAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
}
