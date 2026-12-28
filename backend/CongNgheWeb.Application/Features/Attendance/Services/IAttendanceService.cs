using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Attendance.DTOs;

namespace CongNgheWeb.Application.Features.Attendance.Services;

public interface IAttendanceService
{
    Task<IReadOnlyList<AttendanceSessionDto>> GetSessionsAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<AttendanceSessionDto> OpenSessionAsync(Guid activityId, OpenAttendanceSessionRequest request, CancellationToken cancellationToken = default);
    Task<CloseAttendanceSessionResponse> CloseSessionAsync(Guid sessionId, CancellationToken cancellationToken = default);
    Task<CheckInResponse> CheckInAsync(Guid sessionId, CheckInRequest request, CancellationToken cancellationToken = default);
    Task<ManualAttendanceResponse> RecordManualAttendanceAsync(Guid activityId, ManualAttendanceRequest request, CancellationToken cancellationToken = default);
    Task<ApproveAutoFallbackResponse> ApproveAutoFallbackAsync(Guid sessionId, ApproveAutoFallbackRequest request, CancellationToken cancellationToken = default);

    Task<PagedResult<AttendanceRecordDto>> GetRecordsAsync(
        Guid activityId,
        string? status,
        string? search,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<PagedResult<AttendanceRecordDto>> GetAnomaliesAsync(
        Guid activityId,
        string? search,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<AttendanceRecordDto> ReviewRecordAsync(Guid recordId, ReviewAttendanceRecordRequest request, CancellationToken cancellationToken = default);

    Task<PagedResult<AttendanceAppealDto>> GetAppealsAsync(
        Guid activityId,
        string? status,
        string? search,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<AttendanceAppealDto> CreateAppealAsync(Guid activityId, CreateAppealRequest request, CancellationToken cancellationToken = default);
    Task<AttendanceAppealDto> ReviewAppealAsync(Guid appealId, ReviewAppealRequest request, CancellationToken cancellationToken = default);
}
