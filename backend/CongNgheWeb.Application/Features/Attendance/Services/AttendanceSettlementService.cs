using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Notifications.Services;
using CongNgheWeb.Domain.Entities;
using CongNgheWeb.Domain.Services;

namespace CongNgheWeb.Application.Features.Attendance.Services;

public sealed class AttendanceSettlementService
{
    private readonly IAttendanceRepository _repository;
    private readonly INotificationService _notificationService;
    private readonly IRealtimePublisher _realtimePublisher;
    private readonly IUnitOfWork _unitOfWork;

    public AttendanceSettlementService(
        IAttendanceRepository repository,
        INotificationService notificationService,
        IRealtimePublisher realtimePublisher,
        IUnitOfWork unitOfWork)
    {
        _repository = repository;
        _notificationService = notificationService;
        _realtimePublisher = realtimePublisher;
        _unitOfWork = unitOfWork;
    }

    public async Task SettleEndedActivitiesAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var activities = await _repository.GetEndedActivitiesForSettlementAsync(now, cancellationToken);

        foreach (var activity in activities)
        {
            await SettleSingleActivityAsync(activity, now, cancellationToken);
        }
    }

    private async Task SettleSingleActivityAsync(Activity activity, DateTimeOffset now, CancellationToken cancellationToken)
    {
        // Case A: Organizer forgot to open any attendance session -> create AUTO_FALLBACK pending approval
        if (activity.AttendanceSessions.Count == 0)
        {
            var registeredList = activity.Registrations
                .Where(r => string.Equals(r.Status, "REGISTERED", StringComparison.OrdinalIgnoreCase))
                .ToList();

            if (registeredList.Count == 0)
            {
                return;
            }

            var fallbackSession = new AttendanceSession
            {
                ActivityId = activity.Id,
                SessionType = "AUTO_FALLBACK",
                OpenedAt = now,
                RequiresOrganizerApproval = true
            };

            await _repository.AddSessionAsync(fallbackSession, cancellationToken);

            foreach (var reg in registeredList)
            {
                await _repository.AddRecordAsync(new AttendanceRecord
                {
                    SessionId = fallbackSession.Id,
                    ActivityId = activity.Id,
                    UserId = reg.UserId,
                    Method = "AUTO_FALLBACK",
                    Status = "PENDING_APPROVAL",
                    CheckedAt = now
                }, cancellationToken);
            }

            await _unitOfWork.SaveChangesAsync(cancellationToken);

            await _notificationService.CreateAndPushAsync(
                activity.CreatedBy,
                "AUTO_FALLBACK_PENDING",
                "Cần duyệt chốt điểm danh tự động",
                $"Hoạt động \"{activity.Title}\" đã kết thúc nhưng chưa có phiên điểm danh. Hệ thống đã tạo phiên AUTO_FALLBACK chờ bạn duyệt chốt.",
                activity.Id,
                cancellationToken);

            return;
        }

        // If only unapproved AUTO_FALLBACK exists, wait for organizer approval — do not award or mark ABSENT
        var hasUnapprovedFallbackOnly = activity.AttendanceSessions.All(s =>
            string.Equals(s.SessionType, "AUTO_FALLBACK", StringComparison.OrdinalIgnoreCase) &&
            s.RequiresOrganizerApproval);

        if (hasUnapprovedFallbackOnly)
        {
            return;
        }

        // Wait until all active timed attendance sessions have expired or been closed
        // so GPS cluster re-evaluation runs before credits are finalized.
        var hasActiveUnexpiredSession = activity.AttendanceSessions.Any(s =>
            !s.ClosedAt.HasValue && s.ExpiresAt.HasValue && s.ExpiresAt.Value > now);
        if (hasActiveUnexpiredSession)
        {
            return;
        }

        // Re-evaluate and close any expired open sessions
        foreach (var openSession in activity.AttendanceSessions.Where(s => !s.ClosedAt.HasValue && s.ExpiresAt.HasValue && s.ExpiresAt.Value <= now))
        {
            openSession.ClosedAt = now;
            var gpsRecords = activity.AttendanceRecords
                .Where(r => r.SessionId == openSession.Id &&
                            string.Equals(r.Method, "GPS_BUTTON", StringComparison.OrdinalIgnoreCase) &&
                            r.Latitude.HasValue && r.Longitude.HasValue &&
                            r.Status is "VALID" or "ANOMALY_PENDING")
                .ToList();

            if (gpsRecords.Count > 0)
            {
                var samples = gpsRecords.Select(r => new GpsSample(r.Id, r.Latitude!.Value, r.Longitude!.Value)).ToList();
                var analyzed = GpsClusterAnalyzer
                    .AnalyzeCluster(samples, activity.Latitude, activity.Longitude, activity.GeofenceRadiusMeters, 100)
                    .ToDictionary(x => x.RecordId);

                foreach (var rec in gpsRecords)
                {
                    if (analyzed.TryGetValue(rec.Id, out var res))
                    {
                        rec.DistanceToVenueM = res.DistanceToVenueMeters;
                        rec.DistanceToClusterM = res.DistanceToClusterMeters;
                        rec.Status = res.Status;
                        rec.AnomalyReason = res.AnomalyReason;
                    }
                }
            }

            await _realtimePublisher.PublishToActivityAsync(
                activity.Id,
                "AttendanceSessionClosed",
                new { sessionId = openSession.Id, activityId = activity.Id, closedAt = now },
                cancellationToken);
        }

        var recordsByUser = activity.AttendanceRecords
            .GroupBy(r => r.UserId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var creditedUsers = new List<Guid>();
        var absentUsers = new List<Guid>();

        // Only process REGISTERED entries; NEVER overwrite EXCUSED, CANCEL_PENDING, CANCELLED, WAITLISTED, COMPLETED, ABSENT
        foreach (var reg in activity.Registrations.Where(r => string.Equals(r.Status, "REGISTERED", StringComparison.OrdinalIgnoreCase)))
        {
            recordsByUser.TryGetValue(reg.UserId, out var userRecords);
            userRecords ??= [];

            var hasValidAttendance = userRecords.Any(r => r.Status is "VALID" or "APPROVED");
            var hasPendingReview = userRecords.Any(r => r.Status is "ANOMALY_PENDING" or "PENDING_APPROVAL");

            if (hasValidAttendance)
            {
                reg.Status = "COMPLETED";
                var alreadyCredited = await _repository.HasCreditLedgerEntryAsync(reg.UserId, activity.Id, cancellationToken);
                if (!alreadyCredited)
                {
                    await _repository.AddLedgerEntryAsync(new SocialWorkLedger
                    {
                        UserId = reg.UserId,
                        ActivityId = activity.Id,
                        DaysAwarded = activity.SocialWorkDays,
                        EntryType = "ACTIVITY_COMPLETED",
                        Note = "Tự động chốt cộng ngày CTXH sau khi hoạt động kết thúc"
                    }, cancellationToken);
                    creditedUsers.Add(reg.UserId);
                }
            }
            else if (hasPendingReview)
            {
                // Leave as REGISTERED until organizer reviews anomaly/pending record
                continue;
            }
            else
            {
                reg.Status = "ABSENT";
                var hasWarning = await _repository.HasAbsentWarningLedgerEntryAsync(reg.UserId, activity.Id, cancellationToken);
                if (!hasWarning)
                {
                    await _repository.AddLedgerEntryAsync(new SocialWorkLedger
                    {
                        UserId = reg.UserId,
                        ActivityId = activity.Id,
                        DaysAwarded = 0m,
                        EntryType = "ABSENT_WARNING",
                        Note = "Vắng mặt không phép sau khi kết thúc hoạt động"
                    }, cancellationToken);
                    absentUsers.Add(reg.UserId);
                }
            }
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        foreach (var uid in creditedUsers)
        {
            await _notificationService.CreateAndPushAsync(
                uid,
                "SOCIAL_WORK_CREDITED",
                "Đã cộng ngày CTXH",
                $"Bạn đã hoàn thành \"{activity.Title}\" và được cộng {activity.SocialWorkDays:0.0} ngày CTXH.",
                activity.Id,
                cancellationToken);
        }

        foreach (var uid in absentUsers)
        {
            await _notificationService.CreateAndPushAsync(
                uid,
                "ABSENT_WARNING",
                "Cảnh báo vắng mặt hoạt động CTXH",
                $"Bạn bị ghi nhận vắng mặt tại hoạt động \"{activity.Title}\". Nếu có tham gia, vui lòng gửi khiếu nại kèm minh chứng.",
                activity.Id,
                cancellationToken);
        }
    }
}
