using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Attendance.DTOs;
using CongNgheWeb.Application.Features.Notifications.Services;
using CongNgheWeb.Domain.Entities;
using CongNgheWeb.Domain.Services;

namespace CongNgheWeb.Application.Features.Attendance.Services;

public sealed class AttendanceService : IAttendanceService
{
    private static readonly HashSet<string> AllowedSessionTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "MAIN_ATTENDANCE", "QR", "MANUAL"
    };

    private static readonly HashSet<string> EligibleRegistrationStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "REGISTERED", "COMPLETED"
    };

    private readonly IAttendanceRepository _repository;
    private readonly IRealtimePublisher _realtimePublisher;
    private readonly INotificationService _notificationService;
    private readonly IAuditWriter _auditWriter;
    private readonly ICurrentUserService _currentUser;
    private readonly IUnitOfWork _unitOfWork;

    public AttendanceService(
        IAttendanceRepository repository,
        IRealtimePublisher realtimePublisher,
        INotificationService notificationService,
        IAuditWriter auditWriter,
        ICurrentUserService currentUser,
        IUnitOfWork unitOfWork)
    {
        _repository = repository;
        _realtimePublisher = realtimePublisher;
        _notificationService = notificationService;
        _auditWriter = auditWriter;
        _currentUser = currentUser;
        _unitOfWork = unitOfWork;
    }

    public async Task<IReadOnlyList<AttendanceSessionDto>> GetSessionsAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        var activity = await _repository.GetActivityByIdAsync(activityId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hoạt động.");

        var canManage = _currentUser.HasPermission("attendance.manage");
        if (canManage)
        {
            EnsureActivityScope(activity);
        }

        var sessions = await _repository.GetSessionsByActivityAsync(activityId, cancellationToken);
        return sessions.Select(s => MapSessionDto(s, includeQrToken: canManage)).ToList();
    }

    public async Task<AttendanceSessionDto> OpenSessionAsync(
        Guid activityId,
        OpenAttendanceSessionRequest request,
        CancellationToken cancellationToken = default)
    {
        var actorId = RequireUserId();
        var activity = await _repository.GetActivityByIdAsync(activityId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hoạt động.");

        EnsureActivityScope(activity);

        var sessionType = string.IsNullOrWhiteSpace(request.SessionType)
            ? "MAIN_ATTENDANCE"
            : request.SessionType.Trim().ToUpperInvariant();

        if (!AllowedSessionTypes.Contains(sessionType))
        {
            throw new BadRequestException("Loại phiên điểm danh chỉ chấp nhận MAIN_ATTENDANCE, QR hoặc MANUAL.");
        }

        var duration = request.DurationMinutes <= 0 ? 20 : Math.Min(request.DurationMinutes, 240);
        var now = DateTimeOffset.UtcNow;

        var session = new AttendanceSession
        {
            ActivityId = activityId,
            SessionType = sessionType,
            OpenedAt = now,
            ExpiresAt = now.AddMinutes(duration),
            ClosedAt = null,
            RequiresOrganizerApproval = false,
            TriggeredBy = actorId,
            QrToken = sessionType == "QR" ? GenerateQrToken() : null
        };

        await _repository.AddSessionAsync(session, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            actorId,
            "ATTENDANCE_SESSION_OPENED",
            "AttendanceSession",
            session.Id.ToString(),
            afterData: new { session.ActivityId, session.SessionType, session.OpenedAt, session.ExpiresAt },
            cancellationToken: cancellationToken);

        var publicPayload = new
        {
            sessionId = session.Id,
            activityId = session.ActivityId,
            sessionType = session.SessionType,
            openedAt = session.OpenedAt,
            expiresAt = session.ExpiresAt
        };
        await _realtimePublisher.PublishToActivityAsync(activityId, "AttendanceSessionOpened", publicPayload, cancellationToken);

        var registeredUserIds = await _repository.GetRegisteredUserIdsAsync(activityId, cancellationToken);
        foreach (var studentId in registeredUserIds)
        {
            await _notificationService.CreateAndPushAsync(
                studentId,
                "ATTENDANCE_SESSION_OPENED",
                "Phiên điểm danh đã mở",
                $"Hoạt động \"{activity.Title}\" vừa mở phiên điểm danh ({duration} phút). Vui lòng điểm danh ngay.",
                activityId,
                cancellationToken);
        }

        return MapSessionDto(session, includeQrToken: true);
    }

    public async Task<CloseAttendanceSessionResponse> CloseSessionAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        var actorId = RequireUserId();
        var session = await _repository.GetSessionWithActivityAsync(sessionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phiên điểm danh.");

        EnsureActivityScope(session.Activity);

        var now = DateTimeOffset.UtcNow;
        session.ClosedAt ??= now;

        var records = await _repository.GetRecordsBySessionAsync(sessionId, cancellationToken);

        // Re-evaluate ALL GPS_BUTTON records on session close to catch early spoofers (<5 samples)
        var gpsRecords = records
            .Where(r => string.Equals(r.Method, "GPS_BUTTON", StringComparison.OrdinalIgnoreCase) &&
                        r.Latitude.HasValue && r.Longitude.HasValue &&
                        r.Status is "VALID" or "ANOMALY_PENDING")
            .ToList();

        if (gpsRecords.Count > 0)
        {
            var samples = gpsRecords
                .Select(r => new GpsSample(r.Id, r.Latitude!.Value, r.Longitude!.Value))
                .ToList();

            var analysisMap = GpsClusterAnalyzer
                .AnalyzeCluster(samples, session.Activity.Latitude, session.Activity.Longitude, session.Activity.GeofenceRadiusMeters, 100)
                .ToDictionary(x => x.RecordId);

            foreach (var rec in gpsRecords)
            {
                if (analysisMap.TryGetValue(rec.Id, out var analysis))
                {
                    rec.DistanceToVenueM = analysis.DistanceToVenueMeters;
                    rec.DistanceToClusterM = analysis.DistanceToClusterMeters;
                    rec.Status = analysis.Status;
                    rec.AnomalyReason = analysis.AnomalyReason;
                }
            }
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var validCount = records.Count(r => r.Status is "VALID" or "APPROVED");
        var anomalyCount = records.Count(r => r.Status == "ANOMALY_PENDING");

        await _auditWriter.WriteAsync(
            actorId,
            "ATTENDANCE_SESSION_CLOSED",
            "AttendanceSession",
            session.Id.ToString(),
            afterData: new { session.ClosedAt, validCount, anomalyCount, totalCount = records.Count },
            cancellationToken: cancellationToken);

        await _realtimePublisher.PublishToActivityAsync(
            session.ActivityId,
            "AttendanceSessionClosed",
            new { sessionId = session.Id, activityId = session.ActivityId, closedAt = session.ClosedAt, validCount, anomalyCount },
            cancellationToken);

        return new CloseAttendanceSessionResponse(session.Id, session.ClosedAt.Value, validCount, anomalyCount, records.Count);
    }

    public async Task<CheckInResponse> CheckInAsync(
        Guid sessionId,
        CheckInRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = RequireUserId();
        var session = await _repository.GetSessionWithActivityAsync(sessionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phiên điểm danh.");

        var now = DateTimeOffset.UtcNow;
        if (session.ClosedAt.HasValue || (session.ExpiresAt.HasValue && session.ExpiresAt.Value < now))
        {
            throw new BadRequestException("Phiên điểm danh đã đóng hoặc hết hạn.");
        }

        var registration = await _repository.GetRegistrationAsync(session.ActivityId, userId, cancellationToken);
        if (registration is null || !EligibleRegistrationStatuses.Contains(registration.Status))
        {
            throw new ForbiddenException("Bạn chưa đăng ký hoạt động này hoặc đăng ký không ở trạng thái hợp lệ.");
        }

        var existing = await _repository.GetRecordBySessionAndUserAsync(sessionId, userId, cancellationToken);
        if (existing is not null)
        {
            throw new ConflictException("Bạn đã điểm danh trong phiên này.");
        }

        var method = string.IsNullOrWhiteSpace(request.Method)
            ? "GPS_BUTTON"
            : request.Method.Trim().ToUpperInvariant();

        AttendanceRecord record;

        if (method == "QR")
        {
            if (string.IsNullOrWhiteSpace(session.QrToken) ||
                string.IsNullOrWhiteSpace(request.QrToken) ||
                !CryptographicOperations.FixedTimeEquals(
                    Encoding.UTF8.GetBytes(session.QrToken),
                    Encoding.UTF8.GetBytes(request.QrToken.Trim())))
            {
                throw new BadRequestException("Mã QR không hợp lệ cho phiên điểm danh này.");
            }

            record = new AttendanceRecord
            {
                SessionId = session.Id,
                ActivityId = session.ActivityId,
                UserId = userId,
                Method = "QR",
                Status = "VALID",
                CheckedAt = now
            };
        }
        else if (method == "GPS_BUTTON")
        {
            if (!request.Latitude.HasValue || !request.Longitude.HasValue ||
                request.Latitude.Value is < -90 or > 90 ||
                request.Longitude.Value is < -180 or > 180)
            {
                throw new BadRequestException("Vui lòng cung cấp tọa độ GPS hợp lệ (latitude, longitude).");
            }

            var newId = Guid.NewGuid();
            var existingRecords = await _repository.GetRecordsBySessionAsync(sessionId, cancellationToken);
            var samples = existingRecords
                .Where(r => string.Equals(r.Method, "GPS_BUTTON", StringComparison.OrdinalIgnoreCase) &&
                            r.Latitude.HasValue && r.Longitude.HasValue)
                .Select(r => new GpsSample(r.Id, r.Latitude!.Value, r.Longitude!.Value))
                .ToList();

            samples.Add(new GpsSample(newId, request.Latitude.Value, request.Longitude.Value));

            var results = GpsClusterAnalyzer.AnalyzeCluster(
                samples,
                session.Activity.Latitude,
                session.Activity.Longitude,
                session.Activity.GeofenceRadiusMeters,
                100);

            var myResult = results.Single(r => r.RecordId == newId);

            record = new AttendanceRecord
            {
                Id = newId,
                SessionId = session.Id,
                ActivityId = session.ActivityId,
                UserId = userId,
                Method = "GPS_BUTTON",
                Latitude = request.Latitude.Value,
                Longitude = request.Longitude.Value,
                DistanceToVenueM = myResult.DistanceToVenueMeters,
                DistanceToClusterM = myResult.DistanceToClusterMeters,
                Status = myResult.Status,
                AnomalyReason = myResult.AnomalyReason,
                CheckedAt = now
            };
        }
        else
        {
            throw new BadRequestException("Phương thức điểm danh chỉ hỗ trợ GPS_BUTTON hoặc QR.");
        }

        await _repository.AddRecordAsync(record, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new CheckInResponse(
            record.Id,
            record.Status,
            record.DistanceToVenueM,
            record.DistanceToClusterM,
            record.AnomalyReason);
    }

    public async Task<ManualAttendanceResponse> RecordManualAttendanceAsync(
        Guid activityId,
        ManualAttendanceRequest request,
        CancellationToken cancellationToken = default)
    {
        var actorId = RequireUserId();
        var activity = await _repository.GetActivityByIdAsync(activityId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hoạt động.");

        EnsureActivityScope(activity);

        if (request.UserIds is null || request.UserIds.Count == 0)
        {
            throw new BadRequestException("Danh sách userIds không được để trống.");
        }

        var sessions = await _repository.GetSessionsByActivityAsync(activityId, cancellationToken);
        var manualSession = sessions.FirstOrDefault(s => s.SessionType == "MANUAL");
        if (manualSession is null)
        {
            manualSession = new AttendanceSession
            {
                ActivityId = activityId,
                SessionType = "MANUAL",
                OpenedAt = DateTimeOffset.UtcNow,
                TriggeredBy = actorId
            };
            await _repository.AddSessionAsync(manualSession, cancellationToken);
        }

        var marked = 0;
        var skipped = 0;
        var now = DateTimeOffset.UtcNow;

        foreach (var targetUserId in request.UserIds.Distinct())
        {
            var existing = await _repository.GetRecordBySessionAndUserAsync(manualSession.Id, targetUserId, cancellationToken);
            if (existing is not null)
            {
                skipped++;
                continue;
            }

            await _repository.AddRecordAsync(new AttendanceRecord
            {
                SessionId = manualSession.Id,
                ActivityId = activityId,
                UserId = targetUserId,
                Method = "MANUAL",
                Status = "VALID",
                CheckedAt = now,
                ReviewedBy = actorId,
                ReviewedAt = now
            }, cancellationToken);
            marked++;
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            actorId,
            "ATTENDANCE_MANUAL_RECORDED",
            "AttendanceSession",
            manualSession.Id.ToString(),
            afterData: new { activityId, marked, skipped, userCount = request.UserIds.Count },
            cancellationToken: cancellationToken);

        return new ManualAttendanceResponse(manualSession.Id, marked, skipped);
    }

    public async Task<ApproveAutoFallbackResponse> ApproveAutoFallbackAsync(
        Guid sessionId,
        ApproveAutoFallbackRequest request,
        CancellationToken cancellationToken = default)
    {
        var actorId = RequireUserId();
        var session = await _repository.GetSessionWithActivityAsync(sessionId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy phiên điểm danh.");

        EnsureActivityScope(session.Activity);

        if (!string.Equals(session.SessionType, "AUTO_FALLBACK", StringComparison.OrdinalIgnoreCase))
        {
            throw new BadRequestException("Chỉ có thể duyệt chốt đối với phiên AUTO_FALLBACK.");
        }

        var now = DateTimeOffset.UtcNow;
        session.RequiresOrganizerApproval = false;
        session.ClosedAt ??= now;

        var records = await _repository.GetRecordsBySessionAsync(sessionId, cancellationToken);
        var recordMap = records.ToDictionary(r => r.UserId);
        var approvedIds = (request.ApprovedUserIds ?? []).Distinct().ToList();

        var approvedCount = 0;
        var creditedCount = 0;

        foreach (var uid in approvedIds)
        {
            if (recordMap.TryGetValue(uid, out var rec))
            {
                rec.Status = "APPROVED";
                rec.ReviewedBy = actorId;
                rec.ReviewedAt = now;
            }
            else
            {
                await _repository.AddRecordAsync(new AttendanceRecord
                {
                    SessionId = sessionId,
                    ActivityId = session.ActivityId,
                    UserId = uid,
                    Method = "AUTO_FALLBACK",
                    Status = "APPROVED",
                    CheckedAt = now,
                    ReviewedBy = actorId,
                    ReviewedAt = now
                }, cancellationToken);
            }
            approvedCount++;

            var reg = await _repository.GetRegistrationAsync(session.ActivityId, uid, cancellationToken);
            if (reg is not null && reg.Status is "REGISTERED" or "ABSENT")
            {
                reg.Status = "COMPLETED";
            }

            var warnings = await _repository.GetActiveAbsentWarningsAsync(uid, session.ActivityId, cancellationToken);
            foreach (var warning in warnings)
            {
                warning.IsRevoked = true;
            }

            var alreadyCredited = await _repository.HasCreditLedgerEntryAsync(uid, session.ActivityId, cancellationToken);
            if (!alreadyCredited)
            {
                await _repository.AddLedgerEntryAsync(new SocialWorkLedger
                {
                    UserId = uid,
                    ActivityId = session.ActivityId,
                    DaysAwarded = session.Activity.SocialWorkDays,
                    EntryType = "ACTIVITY_COMPLETED",
                    Note = "Duyệt chốt phiên điểm danh tự động (AUTO_FALLBACK)"
                }, cancellationToken);
                creditedCount++;

                await _notificationService.CreateAndPushAsync(
                    uid,
                    "SOCIAL_WORK_CREDITED",
                    "Đã cộng ngày CTXH",
                    $"Bạn được cộng {session.Activity.SocialWorkDays:0.0} ngày CTXH cho hoạt động \"{session.Activity.Title}\".",
                    session.ActivityId,
                    cancellationToken);
            }
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            actorId,
            "AUTO_FALLBACK_APPROVED",
            "AttendanceSession",
            session.Id.ToString(),
            afterData: new { approvedCount, creditedCount },
            cancellationToken: cancellationToken);

        return new ApproveAutoFallbackResponse(session.Id, approvedCount, creditedCount);
    }

    public async Task<PagedResult<AttendanceRecordDto>> GetRecordsAsync(
        Guid activityId,
        string? status,
        string? search,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var activity = await _repository.GetActivityByIdAsync(activityId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hoạt động.");

        EnsureActivityScope(activity);

        var normalizedPage = page < 1 ? 1 : page;
        var normalizedPageSize = pageSize is < 1 or > 100 ? 20 : pageSize;

        var (items, totalCount) = await _repository.GetPagedRecordsAsync(
            activityId, status, search, sortBy, sortOrder, normalizedPage, normalizedPageSize, cancellationToken);

        return new PagedResult<AttendanceRecordDto>(
            items.Select(MapRecordDto).ToList(),
            normalizedPage,
            normalizedPageSize,
            totalCount);
    }

    public Task<PagedResult<AttendanceRecordDto>> GetAnomaliesAsync(
        Guid activityId,
        string? search,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        return GetRecordsAsync(activityId, "ANOMALY_PENDING", search, sortBy, sortOrder, page, pageSize, cancellationToken);
    }

    public async Task<AttendanceRecordDto> ReviewRecordAsync(
        Guid recordId,
        ReviewAttendanceRecordRequest request,
        CancellationToken cancellationToken = default)
    {
        var actorId = RequireUserId();
        var record = await _repository.GetRecordByIdWithActivityAsync(recordId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bản ghi điểm danh.");

        EnsureActivityScope(record.Activity);

        var beforeStatus = record.Status;
        record.Status = request.Approved ? "APPROVED" : "REJECTED";
        record.ReviewerNote = request.Note?.Trim();
        record.ReviewedBy = actorId;
        record.ReviewedAt = DateTimeOffset.UtcNow;

        if (request.Approved)
        {
            var reg = await _repository.GetRegistrationAsync(record.ActivityId, record.UserId, cancellationToken);
            if (reg is not null && reg.Status is "REGISTERED" or "ABSENT")
            {
                reg.Status = "COMPLETED";
            }

            var warnings = await _repository.GetActiveAbsentWarningsAsync(record.UserId, record.ActivityId, cancellationToken);
            foreach (var warning in warnings)
            {
                warning.IsRevoked = true;
            }

            if (record.Activity.EndTime <= DateTimeOffset.UtcNow)
            {
                var alreadyCredited = await _repository.HasCreditLedgerEntryAsync(record.UserId, record.ActivityId, cancellationToken);
                if (!alreadyCredited)
                {
                    await _repository.AddLedgerEntryAsync(new SocialWorkLedger
                    {
                        UserId = record.UserId,
                        ActivityId = record.ActivityId,
                        DaysAwarded = record.Activity.SocialWorkDays,
                        EntryType = "ACTIVITY_COMPLETED",
                        Note = "Duyệt ca điểm danh bất thường hợp lệ"
                    }, cancellationToken);
                }
            }

            await _notificationService.CreateAndPushAsync(
                record.UserId,
                "ATTENDANCE_REVIEWED",
                "Điểm danh đã được xác nhận",
                $"Điểm danh của bạn tại \"{record.Activity.Title}\" đã được duyệt hợp lệ.",
                record.ActivityId,
                cancellationToken);
        }
        else
        {
            await _notificationService.CreateAndPushAsync(
                record.UserId,
                "ATTENDANCE_REVIEWED",
                "Điểm danh không được chấp nhận",
                $"Điểm danh của bạn tại \"{record.Activity.Title}\" bị từ chối. Lý do: {record.ReviewerNote ?? "Không đạt yêu cầu"}.",
                record.ActivityId,
                cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            actorId,
            "ATTENDANCE_RECORD_REVIEWED",
            "AttendanceRecord",
            record.Id.ToString(),
            beforeData: new { status = beforeStatus },
            afterData: new { status = record.Status, reviewerNote = record.ReviewerNote },
            cancellationToken: cancellationToken);

        return MapRecordDto(record);
    }

    public async Task<PagedResult<AttendanceAppealDto>> GetAppealsAsync(
        Guid activityId,
        string? status,
        string? search,
        string? sortBy,
        string? sortOrder,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var activity = await _repository.GetActivityByIdAsync(activityId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hoạt động.");

        EnsureActivityScope(activity);

        var normalizedPage = page < 1 ? 1 : page;
        var normalizedPageSize = pageSize is < 1 or > 100 ? 20 : pageSize;

        var (items, totalCount) = await _repository.GetPagedAppealsAsync(
            activityId, status, search, sortBy, sortOrder, normalizedPage, normalizedPageSize, cancellationToken);

        return new PagedResult<AttendanceAppealDto>(
            items.Select(MapAppealDto).ToList(),
            normalizedPage,
            normalizedPageSize,
            totalCount);
    }

    public async Task<AttendanceAppealDto> CreateAppealAsync(
        Guid activityId,
        CreateAppealRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = RequireUserId();
        var activity = await _repository.GetActivityByIdAsync(activityId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hoạt động.");

        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            throw new BadRequestException("Vui lòng nhập lý do khiếu nại.");
        }

        var evidenceList = (request.EvidenceUrls ?? [])
            .Where(u => !string.IsNullOrWhiteSpace(u))
            .Select(u => u.Trim())
            .ToList();

        if (evidenceList.Count == 0 || evidenceList.Any(u => !u.StartsWith("evidences/", StringComparison.OrdinalIgnoreCase)))
        {
            throw new BadRequestException("Vui lòng đính kèm ít nhất 1 tệp minh chứng hợp lệ trong thư mục evidences/.");
        }

        var appeal = new AttendanceAppeal
        {
            AttendanceRecordId = request.AttendanceRecordId,
            ActivityId = activity.Id,
            UserId = userId,
            Reason = request.Reason.Trim(),
            EvidenceUrls = JsonSerializer.Serialize(evidenceList),
            Status = "PENDING",
            CreatedAt = DateTimeOffset.UtcNow
        };

        await _repository.AddAppealAsync(appeal, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return MapAppealDto(appeal);
    }

    public async Task<AttendanceAppealDto> ReviewAppealAsync(
        Guid appealId,
        ReviewAppealRequest request,
        CancellationToken cancellationToken = default)
    {
        var actorId = RequireUserId();
        var appeal = await _repository.GetAppealWithDetailsAsync(appealId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đơn khiếu nại điểm danh.");

        EnsureActivityScope(appeal.Activity);

        var beforeStatus = appeal.Status;
        appeal.Status = request.Approved ? "APPROVED" : "REJECTED";
        appeal.ReviewerNote = request.ReviewerNote?.Trim();
        appeal.ReviewedBy = actorId;

        if (request.Approved)
        {
            // Revoke ABSENT_WARNING if any
            var activeWarnings = await _repository.GetActiveAbsentWarningsAsync(appeal.UserId, appeal.ActivityId, cancellationToken);
            foreach (var warning in activeWarnings)
            {
                warning.IsRevoked = true;
            }

            if (appeal.AttendanceRecord is not null)
            {
                appeal.AttendanceRecord.Status = "APPROVED";
                appeal.AttendanceRecord.ReviewedBy = actorId;
                appeal.AttendanceRecord.ReviewedAt = DateTimeOffset.UtcNow;
                appeal.AttendanceRecord.ReviewerNote = appeal.ReviewerNote;
            }

            var registration = await _repository.GetRegistrationAsync(appeal.ActivityId, appeal.UserId, cancellationToken);
            if (registration is not null)
            {
                registration.Status = "COMPLETED";
            }

            // Idempotent credit awarding respecting Partial Unique Index
            var alreadyCredited = await _repository.HasCreditLedgerEntryAsync(appeal.UserId, appeal.ActivityId, cancellationToken);
            if (!alreadyCredited)
            {
                await _repository.AddLedgerEntryAsync(new SocialWorkLedger
                {
                    UserId = appeal.UserId,
                    ActivityId = appeal.ActivityId,
                    DaysAwarded = appeal.Activity.SocialWorkDays,
                    EntryType = "APPEAL_APPROVED",
                    Note = appeal.ReviewerNote ?? "Duyệt khiếu nại điểm danh"
                }, cancellationToken);
            }

            await _notificationService.CreateAndPushAsync(
                appeal.UserId,
                "APPEAL_APPROVED",
                "Khiếu nại điểm danh được chấp thuận",
                $"Khiếu nại tại hoạt động \"{appeal.Activity.Title}\" đã được duyệt. Bạn được cộng {appeal.Activity.SocialWorkDays:0.0} ngày CTXH.",
                appeal.ActivityId,
                cancellationToken);
        }
        else
        {
            await _notificationService.CreateAndPushAsync(
                appeal.UserId,
                "APPEAL_REJECTED",
                "Khiếu nại điểm danh bị từ chối",
                $"Khiếu nại tại hoạt động \"{appeal.Activity.Title}\" bị từ chối. Ghi chú: {appeal.ReviewerNote ?? "Không đủ căn cứ"}.",
                appeal.ActivityId,
                cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            actorId,
            "ATTENDANCE_APPEAL_REVIEWED",
            "AttendanceAppeal",
            appeal.Id.ToString(),
            beforeData: new { status = beforeStatus },
            afterData: new { status = appeal.Status, reviewerNote = appeal.ReviewerNote },
            cancellationToken: cancellationToken);

        return MapAppealDto(appeal);
    }

    private Guid RequireUserId()
    {
        return _currentUser.UserId
            ?? throw new UnauthorizedException("Token xác thực không hợp lệ.");
    }

    private void EnsureActivityScope(Activity activity)
    {
        if (_currentUser.IsSchoolWideAdmin)
        {
            return;
        }

        var userId = _currentUser.UserId;
        if (userId.HasValue && activity.CreatedBy == userId.Value)
        {
            return;
        }

        if (activity.FacultyId.HasValue && _currentUser.CanManageFaculty(activity.FacultyId.Value))
        {
            return;
        }

        throw new ForbiddenException("Bạn không có quyền quản lý điểm danh cho hoạt động ngoài phạm vi phụ trách.");
    }

    private static string GenerateQrToken()
    {
        return Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
    }

    private static AttendanceSessionDto MapSessionDto(AttendanceSession s, bool includeQrToken) => new(
        s.Id,
        s.ActivityId,
        s.SessionType,
        s.OpenedAt,
        s.ExpiresAt,
        s.ClosedAt,
        s.RequiresOrganizerApproval,
        includeQrToken ? s.QrToken : null);

    private static AttendanceRecordDto MapRecordDto(AttendanceRecord r) => new(
        r.Id,
        r.SessionId,
        r.ActivityId,
        r.UserId,
        r.User?.StudentCode ?? string.Empty,
        r.User?.FullName ?? string.Empty,
        r.Method,
        r.Latitude,
        r.Longitude,
        r.DistanceToVenueM,
        r.DistanceToClusterM,
        r.Status,
        r.AnomalyReason,
        r.ReviewerNote,
        r.CheckedAt,
        r.ReviewedAt);

    private static AttendanceAppealDto MapAppealDto(AttendanceAppeal a)
    {
        var urls = new List<string>();
        if (!string.IsNullOrWhiteSpace(a.EvidenceUrls))
        {
            try
            {
                urls = JsonSerializer.Deserialize<List<string>>(a.EvidenceUrls) ?? [];
            }
            catch
            {
                urls = [];
            }
        }

        return new AttendanceAppealDto(
            a.Id,
            a.AttendanceRecordId,
            a.ActivityId,
            a.UserId,
            a.User?.StudentCode ?? string.Empty,
            a.User?.FullName ?? string.Empty,
            a.Reason,
            urls,
            a.Status,
            a.ReviewerNote,
            a.ReviewedBy,
            a.CreatedAt);
    }
}
