namespace CongNgheWeb.Application.Features.Attendance.DTOs;

public sealed record OpenAttendanceSessionRequest(
    string SessionType = "MAIN_ATTENDANCE",
    int DurationMinutes = 20);

public sealed record AttendanceSessionDto(
    Guid SessionId,
    Guid ActivityId,
    string SessionType,
    DateTimeOffset OpenedAt,
    DateTimeOffset? ExpiresAt,
    DateTimeOffset? ClosedAt,
    bool RequiresOrganizerApproval,
    string? QrToken);

public sealed record CloseAttendanceSessionResponse(
    Guid SessionId,
    DateTimeOffset ClosedAt,
    int ValidCount,
    int AnomalyCount,
    int TotalCount);

public sealed record CheckInRequest(
    string Method,
    double? Latitude,
    double? Longitude,
    string? QrToken);

public sealed record CheckInResponse(
    Guid RecordId,
    string Status,
    double? DistanceToVenueMeters,
    double? DistanceToClusterMeters,
    string? AnomalyReason);

public sealed record ManualAttendanceRequest(IReadOnlyList<Guid> UserIds);

public sealed record ManualAttendanceResponse(Guid SessionId, int MarkedCount, int SkippedCount);

public sealed record ApproveAutoFallbackRequest(IReadOnlyList<Guid> ApprovedUserIds);

public sealed record ApproveAutoFallbackResponse(Guid SessionId, int ApprovedCount, int CreditedCount);

public sealed record AttendanceRecordDto(
    Guid RecordId,
    Guid SessionId,
    Guid ActivityId,
    Guid UserId,
    string StudentCode,
    string FullName,
    string Method,
    double? Latitude,
    double? Longitude,
    double? DistanceToVenueMeters,
    double? DistanceToClusterMeters,
    string Status,
    string? AnomalyReason,
    string? ReviewerNote,
    DateTimeOffset CheckedAt,
    DateTimeOffset? ReviewedAt);

public sealed record ReviewAttendanceRecordRequest(bool Approved, string? Note);

public sealed record CreateAppealRequest(
    Guid? AttendanceRecordId,
    string Reason,
    IReadOnlyList<string> EvidenceUrls);

public sealed record ReviewAppealRequest(bool Approved, string? ReviewerNote);

public sealed record AttendanceAppealDto(
    Guid Id,
    Guid? AttendanceRecordId,
    Guid ActivityId,
    Guid UserId,
    string StudentCode,
    string FullName,
    string Reason,
    IReadOnlyList<string> EvidenceUrls,
    string Status,
    string? ReviewerNote,
    Guid? ReviewedBy,
    DateTimeOffset CreatedAt);
