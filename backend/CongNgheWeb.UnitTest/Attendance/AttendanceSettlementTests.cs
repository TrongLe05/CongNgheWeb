using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Attendance.Services;
using CongNgheWeb.Application.Features.Notifications.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Attendance;

public sealed class AttendanceSettlementTests
{
    private readonly Mock<IAttendanceRepository> _repoMock = new();
    private readonly Mock<INotificationService> _notificationMock = new();
    private readonly Mock<IRealtimePublisher> _realtimeMock = new();
    private readonly Mock<IUnitOfWork> _uowMock = new();
    private readonly AttendanceSettlementService _sut;

    public AttendanceSettlementTests()
    {
        _sut = new AttendanceSettlementService(
            _repoMock.Object,
            _notificationMock.Object,
            _realtimeMock.Object,
            _uowMock.Object);
    }

    [Fact]
    public async Task SettleEndedActivitiesAsync_ZeroSessionsOpened_CreatesAutoFallbackWithoutAwardingCredits()
    {
        var organizerId = Guid.NewGuid();
        var studentId = Guid.NewGuid();
        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            Title = "Hiến máu nhân đạo",
            CreatedBy = organizerId,
            SocialWorkDays = 2.0m,
            Status = "ENDED",
            EndTime = DateTimeOffset.UtcNow.AddMinutes(-10),
            AttendanceSessions = [],
            Registrations =
            [
                new ActivityRegistration { ActivityId = Guid.Empty, UserId = studentId, Status = "REGISTERED" }
            ],
            AttendanceRecords = []
        };
        activity.Registrations.First().ActivityId = activity.Id;

        AttendanceSession? createdSession = null;
        var addedRecords = new List<AttendanceRecord>();

        _repoMock.Setup(r => r.GetEndedActivitiesForSettlementAsync(It.IsAny<DateTimeOffset>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([activity]);
        _repoMock.Setup(r => r.AddSessionAsync(It.IsAny<AttendanceSession>(), It.IsAny<CancellationToken>()))
            .Callback<AttendanceSession, CancellationToken>((s, _) => createdSession = s)
            .Returns(Task.CompletedTask);
        _repoMock.Setup(r => r.AddRecordAsync(It.IsAny<AttendanceRecord>(), It.IsAny<CancellationToken>()))
            .Callback<AttendanceRecord, CancellationToken>((rec, _) => addedRecords.Add(rec))
            .Returns(Task.CompletedTask);

        await _sut.SettleEndedActivitiesAsync();

        Assert.NotNull(createdSession);
        Assert.Equal("AUTO_FALLBACK", createdSession!.SessionType);
        Assert.True(createdSession.RequiresOrganizerApproval);
        Assert.Single(addedRecords);
        Assert.Equal("PENDING_APPROVAL", addedRecords[0].Status);

        // Must NOT award any social work days
        _repoMock.Verify(r => r.AddLedgerEntryAsync(It.IsAny<SocialWorkLedger>(), It.IsAny<CancellationToken>()), Times.Never);
        // Must notify organizer
        _notificationMock.Verify(
            n => n.CreateAndPushAsync(organizerId, "AUTO_FALLBACK_PENDING", It.IsAny<string>(), It.IsAny<string>(), activity.Id, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task SettleEndedActivitiesAsync_RunTwice_IsIdempotentAndProtectsExcusedCancelPendingAndAnomaly()
    {
        var activityId = Guid.NewGuid();
        var validUserId = Guid.NewGuid();
        var anomalyUserId = Guid.NewGuid();
        var excusedUserId = Guid.NewGuid();
        var cancelPendingUserId = Guid.NewGuid();
        var absentUserId = Guid.NewGuid();

        var session = new AttendanceSession
        {
            Id = Guid.NewGuid(),
            ActivityId = activityId,
            SessionType = "MAIN_ATTENDANCE",
            ClosedAt = DateTimeOffset.UtcNow.AddMinutes(-20)
        };

        var validReg = new ActivityRegistration { ActivityId = activityId, UserId = validUserId, Status = "REGISTERED" };
        var anomalyReg = new ActivityRegistration { ActivityId = activityId, UserId = anomalyUserId, Status = "REGISTERED" };
        var excusedReg = new ActivityRegistration { ActivityId = activityId, UserId = excusedUserId, Status = "EXCUSED" };
        var cancelPendingReg = new ActivityRegistration { ActivityId = activityId, UserId = cancelPendingUserId, Status = "CANCEL_PENDING" };
        var absentReg = new ActivityRegistration { ActivityId = activityId, UserId = absentUserId, Status = "REGISTERED" };

        var activity = new Activity
        {
            Id = activityId,
            Title = "Ngày Chủ nhật xanh",
            CreatedBy = Guid.NewGuid(),
            SocialWorkDays = 1.0m,
            Status = "ENDED",
            EndTime = DateTimeOffset.UtcNow.AddMinutes(-15),
            AttendanceSessions = [session],
            Registrations = [validReg, anomalyReg, excusedReg, cancelPendingReg, absentReg],
            AttendanceRecords =
            [
                new AttendanceRecord { SessionId = session.Id, ActivityId = activityId, UserId = validUserId, Status = "VALID" },
                new AttendanceRecord { SessionId = session.Id, ActivityId = activityId, UserId = anomalyUserId, Status = "ANOMALY_PENDING" }
            ]
        };

        var ledgerEntries = new List<SocialWorkLedger>();

        _repoMock.Setup(r => r.GetEndedActivitiesForSettlementAsync(It.IsAny<DateTimeOffset>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([activity]);
        _repoMock.Setup(r => r.HasCreditLedgerEntryAsync(It.IsAny<Guid>(), activityId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((Guid uid, Guid aid, CancellationToken _) =>
                ledgerEntries.Any(l => l.UserId == uid && l.ActivityId == aid && (l.EntryType == "ACTIVITY_COMPLETED" || l.EntryType == "APPEAL_APPROVED")));
        _repoMock.Setup(r => r.HasAbsentWarningLedgerEntryAsync(It.IsAny<Guid>(), activityId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((Guid uid, Guid aid, CancellationToken _) =>
                ledgerEntries.Any(l => l.UserId == uid && l.ActivityId == aid && l.EntryType == "ABSENT_WARNING"));
        _repoMock.Setup(r => r.AddLedgerEntryAsync(It.IsAny<SocialWorkLedger>(), It.IsAny<CancellationToken>()))
            .Callback<SocialWorkLedger, CancellationToken>((entry, _) => ledgerEntries.Add(entry))
            .Returns(Task.CompletedTask);

        // Run settlement TWICE consecutively
        await _sut.SettleEndedActivitiesAsync();
        await _sut.SettleEndedActivitiesAsync();

        Assert.Equal("COMPLETED", validReg.Status);
        Assert.Equal("REGISTERED", anomalyReg.Status);
        Assert.Equal("EXCUSED", excusedReg.Status);
        Assert.Equal("CANCEL_PENDING", cancelPendingReg.Status);
        Assert.Equal("ABSENT", absentReg.Status);

        // Exactly 1 credit entry for validUserId, 1 absent warning for absentUserId (no duplicates on 2nd run)
        Assert.Single(ledgerEntries, l => l.UserId == validUserId && l.EntryType == "ACTIVITY_COMPLETED");
        Assert.Single(ledgerEntries, l => l.UserId == absentUserId && l.EntryType == "ABSENT_WARNING");
        Assert.Equal(2, ledgerEntries.Count);

        _notificationMock.Verify(
            n => n.CreateAndPushAsync(validUserId, "SOCIAL_WORK_CREDITED", It.IsAny<string>(), It.IsAny<string>(), activityId, It.IsAny<CancellationToken>()),
            Times.Once);
        _notificationMock.Verify(
            n => n.CreateAndPushAsync(absentUserId, "ABSENT_WARNING", It.IsAny<string>(), It.IsAny<string>(), activityId, It.IsAny<CancellationToken>()),
            Times.Once);
    }
}
