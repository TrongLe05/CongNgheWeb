using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Attendance.DTOs;
using CongNgheWeb.Application.Features.Attendance.Services;
using CongNgheWeb.Application.Features.Auth.DTOs;
using CongNgheWeb.Application.Features.Auth.Services;
using CongNgheWeb.Application.Features.Notifications.Services;
using CongNgheWeb.Application.Features.Registrations.DTOs;
using CongNgheWeb.Application.Features.Registrations.Services;
using CongNgheWeb.Application.Features.Users.DTOs;
using CongNgheWeb.Application.Features.Users.Services;
using CongNgheWeb.Domain.Entities;
using CongNgheWeb.Domain.Services;
using Moq;

namespace CongNgheWeb.UnitTest;

public sealed class BackendBugFixRegressionTests
{
    [Fact]
    public async Task CheckInAsync_ManualOrAutoFallbackOrMismatchedMethod_ThrowsBadRequest()
    {
        var repo = new Mock<IAttendanceRepository>();
        var currentUser = new Mock<ICurrentUserService>();
        var studentId = Guid.NewGuid();
        currentUser.Setup(u => u.UserId).Returns(studentId);

        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            Title = "Test",
            Latitude = 10.4568,
            Longitude = 105.6346,
            GeofenceRadiusMeters = 100,
            Status = "IN_PROGRESS",
            StartTime = DateTimeOffset.UtcNow.AddHours(-1),
            EndTime = DateTimeOffset.UtcNow.AddHours(2)
        };

        var sut = new AttendanceService(
            repo.Object,
            Mock.Of<IRealtimePublisher>(),
            Mock.Of<INotificationService>(),
            Mock.Of<IAuditWriter>(),
            currentUser.Object,
            Mock.Of<IUnitOfWork>());

        // 1. MANUAL session rejects self check-in
        var manualSession = new AttendanceSession
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            Activity = activity,
            SessionType = "MANUAL",
            OpenedAt = DateTimeOffset.UtcNow.AddMinutes(-5)
        };
        repo.Setup(r => r.GetSessionWithActivityAsync(manualSession.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(manualSession);

        await Assert.ThrowsAsync<BadRequestException>(() =>
            sut.CheckInAsync(manualSession.Id, new CheckInRequest("GPS_BUTTON", 10.4568, 105.6346, null)));

        // 2. QR session rejects GPS_BUTTON method
        var qrSession = new AttendanceSession
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            Activity = activity,
            SessionType = "QR",
            QrToken = "abc",
            OpenedAt = DateTimeOffset.UtcNow.AddMinutes(-5),
            ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(15)
        };
        repo.Setup(r => r.GetSessionWithActivityAsync(qrSession.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(qrSession);
        repo.Setup(r => r.GetRegistrationAsync(activity.Id, studentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ActivityRegistration { ActivityId = activity.Id, UserId = studentId, Status = "REGISTERED" });

        await Assert.ThrowsAsync<BadRequestException>(() =>
            sut.CheckInAsync(qrSession.Id, new CheckInRequest("GPS_BUTTON", 10.4568, 105.6346, null)));
    }

    [Fact]
    public async Task ReviewRecordAsync_ApprovedBeforeEndTime_KeepsRegistrationRegisteredForSettlement()
    {
        var repo = new Mock<IAttendanceRepository>();
        var currentUser = new Mock<ICurrentUserService>();
        var uow = new Mock<IUnitOfWork>();
        var adminId = Guid.NewGuid();
        var studentId = Guid.NewGuid();
        currentUser.Setup(u => u.UserId).Returns(adminId);
        currentUser.Setup(u => u.IsSchoolWideAdmin).Returns(true);

        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            Title = "Ongoing Activity",
            SocialWorkDays = 1.0m,
            EndTime = DateTimeOffset.UtcNow.AddHours(2)
        };
        var record = new AttendanceRecord
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            Activity = activity,
            UserId = studentId,
            Status = "ANOMALY_PENDING"
        };
        var reg = new ActivityRegistration
        {
            ActivityId = activity.Id,
            UserId = studentId,
            Status = "REGISTERED"
        };

        repo.Setup(r => r.GetRecordByIdWithActivityAsync(record.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(record);
        repo.Setup(r => r.GetRegistrationAsync(activity.Id, studentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(reg);
        repo.Setup(r => r.GetActiveAbsentWarningsAsync(studentId, activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        var sut = new AttendanceService(
            repo.Object,
            Mock.Of<IRealtimePublisher>(),
            Mock.Of<INotificationService>(),
            Mock.Of<IAuditWriter>(),
            currentUser.Object,
            uow.Object);

        await sut.ReviewRecordAsync(record.Id, new ReviewAttendanceRecordRequest(true, "OK"));

        Assert.Equal("APPROVED", record.Status);
        Assert.Equal("REGISTERED", reg.Status);

        // Second review attempt must throw ConflictException
        await Assert.ThrowsAsync<ConflictException>(() =>
            sut.ReviewRecordAsync(record.Id, new ReviewAttendanceRecordRequest(false, "Changed mind")));
    }

    [Fact]
    public async Task CreateAppealAsync_OtherUsersRecordOrPathTraversal_Rejected()
    {
        var repo = new Mock<IAttendanceRepository>();
        var currentUser = new Mock<ICurrentUserService>();
        var studentA = Guid.NewGuid();
        var studentB = Guid.NewGuid();
        var activity = new Activity { Id = Guid.NewGuid(), Title = "Test" };
        var otherRecordId = Guid.NewGuid();

        currentUser.Setup(u => u.UserId).Returns(studentA);
        repo.Setup(r => r.GetActivityByIdAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activity);
        repo.Setup(r => r.GetRegistrationAsync(activity.Id, studentA, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ActivityRegistration { ActivityId = activity.Id, UserId = studentA, Status = "ABSENT" });
        repo.Setup(r => r.GetRecordByIdWithActivityAsync(otherRecordId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new AttendanceRecord { Id = otherRecordId, ActivityId = activity.Id, UserId = studentB });

        var sut = new AttendanceService(
            repo.Object,
            Mock.Of<IRealtimePublisher>(),
            Mock.Of<INotificationService>(),
            Mock.Of<IAuditWriter>(),
            currentUser.Object,
            Mock.Of<IUnitOfWork>());

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            sut.CreateAppealAsync(activity.Id, new CreateAppealRequest(otherRecordId, "Reason", ["evidences/a/b/c.png"])));

        await Assert.ThrowsAsync<BadRequestException>(() =>
            sut.CreateAppealAsync(activity.Id, new CreateAppealRequest(null, "Reason", ["evidences/../avatars/secret.png"])));
    }

    [Fact]
    public void GpsClusterAnalyzer_MajorityOutOfVenueSpoofers_DoesNotPoisonLegitimateStudents()
    {
        const double venueLat = 10.4568;
        const double venueLng = 105.6346;

        var samples = new List<GpsSample>();
        // 5 legitimate students at the venue
        for (var i = 0; i < 5; i++)
        {
            samples.Add(new GpsSample(Guid.NewGuid(), venueLat + i * 0.00001, venueLng));
        }
        // 10 spoofers 5km away
        for (var i = 0; i < 10; i++)
        {
            samples.Add(new GpsSample(Guid.NewGuid(), venueLat + 0.05, venueLng + 0.05));
        }

        var results = GpsClusterAnalyzer.AnalyzeCluster(samples, venueLat, venueLng, radiusMeters: 150);

        Assert.Equal(5, results.Count(r => r.Status == "VALID"));
        Assert.Equal(10, results.Count(r => r.Status == "ANOMALY_PENDING" && r.AnomalyReason == "OUT_OF_VENUE_RADIUS"));
    }

    [Fact]
    public async Task AuthService_ChangePasswordSameAsCurrent_ThrowsBadRequest()
    {
        var userId = Guid.NewGuid();
        var user = new User { Id = userId, Email = "sv@dthu.edu.vn", PasswordHash = "hash" };
        var authRepo = new Mock<IAuthRepository>();
        var hasher = new Mock<IPasswordHasher>();
        authRepo.Setup(r => r.FindUserByIdWithRolesAsync(userId, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        hasher.Setup(h => h.Verify("Same@Pass1", "hash")).Returns(true);

        var sut = new AuthService(
            authRepo.Object,
            Mock.Of<IUnitOfWork>(),
            hasher.Object,
            Mock.Of<IPasswordStrengthValidator>(),
            Mock.Of<IJwtTokenGenerator>(),
            Mock.Of<IPermissionCacheInvalidator>(),
            Mock.Of<IEmailOtpSender>());

        await Assert.ThrowsAsync<BadRequestException>(() =>
            sut.ChangePasswordAsync(userId, new ChangePasswordRequest("Same@Pass1", "Same@Pass1", "Same@Pass1")));
    }

    [Fact]
    public async Task UserManagementService_CreateUserWithRolesWithoutRolesManagePermission_ThrowsForbidden()
    {
        var userRepo = new Mock<IUserManagementRepository>();
        var currentUser = new Mock<ICurrentUserService>();
        currentUser.Setup(u => u.IsSchoolWideAdmin).Returns(true);
        currentUser.Setup(u => u.HasPermission("roles.manage")).Returns(false);

        var pwdGen = new Mock<IDefaultPasswordGenerator>();
        pwdGen.Setup(g => g.GenerateByMode(It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<string?>())).Returns("Pass@1234");
        var hasher = new Mock<IPasswordHasher>();
        hasher.Setup(h => h.Hash(It.IsAny<string>())).Returns("hashed");

        var sut = new UserManagementService(
            userRepo.Object,
            Mock.Of<IAuthRepository>(),
            Mock.Of<IUnitOfWork>(),
            hasher.Object,
            pwdGen.Object,
            Mock.Of<IStudentImportParser>(),
            Mock.Of<IPermissionCacheInvalidator>(),
            Mock.Of<IMandatoryAssignmentService>(),
            Mock.Of<IAuditWriter>(),
            currentUser.Object);

        var req = new CreateUserRequest(
            null,
            "newadmin@dthu.edu.vn",
            "Attacker",
            null,
            null,
            null,
            null,
            null,
            "RANDOM_STRONG",
            [new RoleAssignmentRequestItem(Guid.NewGuid(), null)]);

        await Assert.ThrowsAsync<ForbiddenException>(() => sut.CreateUserAsync(req, Guid.NewGuid()));
    }

    [Fact]
    public async Task RegistrationService_CancelCompletedRegistration_ThrowsConflict()
    {
        var repo = new Mock<IRegistrationRepository>();
        var uow = new Mock<IUnitOfWork>();
        var currentUser = new Mock<ICurrentUserService>();
        var studentId = Guid.NewGuid();
        var activityId = Guid.NewGuid();

        currentUser.SetupGet(u => u.UserId).Returns(studentId);
        uow.Setup(u => u.BeginTransactionAsync(It.IsAny<CancellationToken>())).ReturnsAsync(Mock.Of<IAppTransaction>());
        repo.Setup(r => r.GetActivityForUpdateAsync(activityId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Activity { Id = activityId, Title = "Done", IsMandatory = false });
        repo.Setup(r => r.GetRegistrationAsync(activityId, studentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ActivityRegistration { ActivityId = activityId, UserId = studentId, Status = "COMPLETED" });

        var sut = new RegistrationService(
            repo.Object,
            uow.Object,
            currentUser.Object,
            Mock.Of<IRealtimePublisher>(),
            Mock.Of<IAuditWriter>(),
            Mock.Of<IRegistrationExcelExporter>());

        await Assert.ThrowsAsync<ConflictException>(() => sut.CancelOwnAsync(activityId));
    }
}
