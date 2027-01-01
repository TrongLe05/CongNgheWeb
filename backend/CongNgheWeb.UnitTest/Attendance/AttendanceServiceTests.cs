using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Attendance.DTOs;
using CongNgheWeb.Application.Features.Attendance.Services;
using CongNgheWeb.Application.Features.Notifications.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Attendance;

public sealed class AttendanceServiceTests
{
    private readonly Mock<IAttendanceRepository> _repoMock = new();
    private readonly Mock<IRealtimePublisher> _realtimeMock = new();
    private readonly Mock<INotificationService> _notificationMock = new();
    private readonly Mock<IAuditWriter> _auditMock = new();
    private readonly Mock<ICurrentUserService> _currentUserMock = new();
    private readonly Mock<IUnitOfWork> _uowMock = new();
    private readonly AttendanceService _sut;

    private const double VenueLat = 10.456800;
    private const double VenueLng = 105.634600;

    public AttendanceServiceTests()
    {
        _sut = new AttendanceService(
            _repoMock.Object,
            _realtimeMock.Object,
            _notificationMock.Object,
            _auditMock.Object,
            _currentUserMock.Object,
            _uowMock.Object);
    }

    [Fact]
    public async Task CheckInAsync_UnregisteredStudent_ThrowsForbiddenException()
    {
        var studentId = Guid.NewGuid();
        var activity = CreateActivity();
        var session = CreateOpenSession(activity);

        _currentUserMock.Setup(u => u.UserId).Returns(studentId);
        _repoMock.Setup(r => r.GetSessionWithActivityAsync(session.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(session);
        _repoMock.Setup(r => r.GetRegistrationAsync(activity.Id, studentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((ActivityRegistration?)null);

        var request = new CheckInRequest("GPS_BUTTON", VenueLat, VenueLng, null);

        await Assert.ThrowsAsync<ForbiddenException>(() => _sut.CheckInAsync(session.Id, request));
    }

    [Fact]
    public async Task CheckInAsync_QrMethodWithValidToken_BypassesGpsAndMarksValid()
    {
        var studentId = Guid.NewGuid();
        var activity = CreateActivity();
        var session = CreateOpenSession(activity, sessionType: "QR", qrToken: "secret-qr-token-123");
        AttendanceRecord? added = null;

        _currentUserMock.Setup(u => u.UserId).Returns(studentId);
        _repoMock.Setup(r => r.GetSessionWithActivityAsync(session.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(session);
        _repoMock.Setup(r => r.GetRegistrationAsync(activity.Id, studentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ActivityRegistration { ActivityId = activity.Id, UserId = studentId, Status = "REGISTERED" });
        _repoMock.Setup(r => r.GetRecordBySessionAndUserAsync(session.Id, studentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((AttendanceRecord?)null);
        _repoMock.Setup(r => r.AddRecordAsync(It.IsAny<AttendanceRecord>(), It.IsAny<CancellationToken>()))
            .Callback<AttendanceRecord, CancellationToken>((rec, _) => added = rec)
            .Returns(Task.CompletedTask);

        var result = await _sut.CheckInAsync(session.Id, new CheckInRequest("QR", null, null, "secret-qr-token-123"));

        Assert.Equal("VALID", result.Status);
        Assert.NotNull(added);
        Assert.Equal("QR", added!.Method);
        Assert.Null(added.Latitude);
    }

    [Fact]
    public async Task CloseSessionAsync_EarlySpooferCheckedInUnderFiveSamples_ReEvaluatedToAnomalyPending()
    {
        var organizerId = Guid.NewGuid();
        var activity = CreateActivity(createdBy: organizerId, radiusMeters: 200);
        var session = CreateOpenSession(activity);

        var earlySpoofer = new AttendanceRecord
        {
            Id = Guid.NewGuid(),
            SessionId = session.Id,
            ActivityId = activity.Id,
            UserId = Guid.NewGuid(),
            Method = "GPS_BUTTON",
            Latitude = VenueLat + 0.00122, // ~135m from real cluster, within 200m radius
            Longitude = VenueLng,
            Status = "VALID"
        };

        var records = new List<AttendanceRecord> { earlySpoofer };
        for (var i = 0; i < 50; i++)
        {
            records.Add(new AttendanceRecord
            {
                Id = Guid.NewGuid(),
                SessionId = session.Id,
                ActivityId = activity.Id,
                UserId = Guid.NewGuid(),
                Method = "GPS_BUTTON",
                Latitude = VenueLat,
                Longitude = VenueLng,
                Status = "VALID"
            });
        }

        _currentUserMock.Setup(u => u.UserId).Returns(organizerId);
        _currentUserMock.Setup(u => u.IsSchoolWideAdmin).Returns(true);
        _repoMock.Setup(r => r.GetSessionWithActivityAsync(session.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(session);
        _repoMock.Setup(r => r.GetRecordsBySessionAsync(session.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(records);

        var result = await _sut.CloseSessionAsync(session.Id);

        Assert.NotNull(session.ClosedAt);
        Assert.Equal("ANOMALY_PENDING", earlySpoofer.Status);
        Assert.Equal("CLUSTER_OUTLIER (>100m)", earlySpoofer.AnomalyReason);
        Assert.Equal(50, result.ValidCount);
        Assert.Equal(1, result.AnomalyCount);

        _realtimeMock.Verify(
            p => p.PublishToActivityAsync(activity.Id, "AttendanceSessionClosed", It.IsAny<object>(), It.IsAny<CancellationToken>()),
            Times.Once);
        _auditMock.Verify(
            a => a.WriteAsync(organizerId, "ATTENDANCE_SESSION_CLOSED", "AttendanceSession", session.Id.ToString(), It.IsAny<object?>(), It.IsAny<object?>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task ReviewAppealAsync_Approved_RevokesAbsentWarningAwardsAppealApprovedAndCompletesRegistration()
    {
        var reviewerId = Guid.NewGuid();
        var studentId = Guid.NewGuid();
        var activity = CreateActivity(createdBy: reviewerId, socialWorkDays: 1.5m);
        var appeal = new AttendanceAppeal
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            UserId = studentId,
            AttendanceRecordId = null,
            Reason = "Có tham gia đầy đủ nhưng quên bấm điểm danh",
            EvidenceUrls = "[\"evidences/act/user/proof.jpg\"]",
            Status = "PENDING",
            Activity = activity
        };
        var registration = new ActivityRegistration
        {
            ActivityId = activity.Id,
            UserId = studentId,
            Status = "ABSENT"
        };
        var absentWarning = new SocialWorkLedger
        {
            UserId = studentId,
            ActivityId = activity.Id,
            EntryType = "ABSENT_WARNING",
            DaysAwarded = 0m,
            IsRevoked = false
        };

        SocialWorkLedger? addedLedger = null;

        _currentUserMock.Setup(u => u.UserId).Returns(reviewerId);
        _currentUserMock.Setup(u => u.IsSchoolWideAdmin).Returns(true);
        _repoMock.Setup(r => r.GetAppealWithDetailsAsync(appeal.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(appeal);
        _repoMock.Setup(r => r.GetRegistrationAsync(activity.Id, studentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(registration);
        _repoMock.Setup(r => r.GetActiveAbsentWarningsAsync(studentId, activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync([absentWarning]);
        _repoMock.Setup(r => r.HasCreditLedgerEntryAsync(studentId, activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
        _repoMock.Setup(r => r.AddLedgerEntryAsync(It.IsAny<SocialWorkLedger>(), It.IsAny<CancellationToken>()))
            .Callback<SocialWorkLedger, CancellationToken>((entry, _) => addedLedger = entry)
            .Returns(Task.CompletedTask);

        var result = await _sut.ReviewAppealAsync(appeal.Id, new ReviewAppealRequest(true, "Hợp lệ"));

        Assert.Equal("APPROVED", result.Status);
        Assert.True(absentWarning.IsRevoked);
        Assert.Equal("COMPLETED", registration.Status);
        Assert.NotNull(addedLedger);
        Assert.Equal("APPEAL_APPROVED", addedLedger!.EntryType);
        Assert.Equal(1.5m, addedLedger.DaysAwarded);
        _auditMock.Verify(
            a => a.WriteAsync(reviewerId, "ATTENDANCE_APPEAL_REVIEWED", "AttendanceAppeal", appeal.Id.ToString(), It.IsAny<object?>(), It.IsAny<object?>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    private static Activity CreateActivity(Guid? createdBy = null, int radiusMeters = 100, decimal socialWorkDays = 1.0m) => new()
    {
        Id = Guid.NewGuid(),
        Title = "Chiến dịch Mùa Hè Xanh",
        Latitude = VenueLat,
        Longitude = VenueLng,
        GeofenceRadiusMeters = radiusMeters,
        SocialWorkDays = socialWorkDays,
        CreatedBy = createdBy ?? Guid.NewGuid(),
        Status = "IN_PROGRESS",
        StartTime = DateTimeOffset.UtcNow.AddHours(-1),
        EndTime = DateTimeOffset.UtcNow.AddHours(2)
    };

    private static AttendanceSession CreateOpenSession(Activity activity, string sessionType = "MAIN_ATTENDANCE", string? qrToken = null) => new()
    {
        Id = Guid.NewGuid(),
        ActivityId = activity.Id,
        Activity = activity,
        SessionType = sessionType,
        OpenedAt = DateTimeOffset.UtcNow.AddMinutes(-5),
        ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(15),
        ClosedAt = null,
        QrToken = qrToken
    };
}
