using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Registrations.DTOs;
using CongNgheWeb.Application.Features.Registrations.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Registrations;

public sealed class RegistrationServiceTests
{
    private readonly Mock<IRegistrationRepository> _repo = new();
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IRepository<ActivityRegistration>> _regRepo = new();
    private readonly Mock<IAppTransaction> _tx = new();
    private readonly Mock<ICurrentUserService> _currentUser = new();
    private readonly Mock<IRealtimePublisher> _realtime = new();
    private readonly Mock<IAuditWriter> _audit = new();
    private readonly Mock<IRegistrationExcelExporter> _excel = new();

    private readonly Guid _facultyA = Guid.NewGuid();
    private readonly Guid _studentId = Guid.NewGuid();
    private readonly Guid _organizerId = Guid.NewGuid();
    private readonly RegistrationService _sut;

    public RegistrationServiceTests()
    {
        _uow.Setup(x => x.Repository<ActivityRegistration>()).Returns(_regRepo.Object);
        _uow.Setup(x => x.BeginTransactionAsync(It.IsAny<CancellationToken>())).ReturnsAsync(_tx.Object);
        _uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

        _sut = new RegistrationService(
            _repo.Object,
            _uow.Object,
            _currentUser.Object,
            _realtime.Object,
            _audit.Object,
            _excel.Object);
    }

    private void SetupStudent(Guid? userId = null, string cohort = "K23", string[]? roles = null)
    {
        var uid = userId ?? _studentId;
        var roleSet = new HashSet<string>(roles ?? ["STUDENT"], StringComparer.OrdinalIgnoreCase);
        _currentUser.SetupGet(x => x.UserId).Returns(uid);
        _currentUser.SetupGet(x => x.IsAuthenticated).Returns(true);
        _currentUser.SetupGet(x => x.Roles).Returns(roleSet);
        _currentUser.SetupGet(x => x.FacultyScopes).Returns(new HashSet<Guid>());
        _currentUser.SetupGet(x => x.IsSchoolWideAdmin).Returns(false);

        _repo.Setup(x => x.GetUserContextAsync(uid, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserRegistrationContext(
                uid, "0023410001", "sv@dthu.edu.vn", _facultyA, "CNTT",
                Guid.NewGuid(), "DHCNTT23A", Guid.NewGuid(), cohort, roleSet));
    }

    private void SetupOrganizer(bool schoolWide = false)
    {
        var scopes = schoolWide ? new HashSet<Guid>() : new HashSet<Guid> { _facultyA };
        _currentUser.SetupGet(x => x.UserId).Returns(_organizerId);
        _currentUser.SetupGet(x => x.IsAuthenticated).Returns(true);
        _currentUser.SetupGet(x => x.Roles).Returns(new HashSet<string>(["ORGANIZER"], StringComparer.OrdinalIgnoreCase));
        _currentUser.SetupGet(x => x.FacultyScopes).Returns(scopes);
        _currentUser.SetupGet(x => x.IsSchoolWideAdmin).Returns(schoolWide);
        _currentUser.Setup(x => x.CanManageFaculty(It.IsAny<Guid>())).Returns((Guid f) => schoolWide || scopes.Contains(f));
    }

    private Activity BuildOpenActivity(int maxParticipants = 100, bool isMandatory = false)
    {
        var now = DateTimeOffset.UtcNow;
        return new Activity
        {
            Id = Guid.NewGuid(),
            Title = "Ngày Chủ nhật xanh",
            FacultyId = _facultyA,
            Status = "REGISTRATION_OPEN",
            RegistrationOpenAt = now.AddDays(-1),
            RegistrationCloseAt = now.AddDays(2),
            StartTime = now.AddDays(3),
            EndTime = now.AddDays(3).AddHours(4),
            MaxParticipants = maxParticipants,
            IsMandatory = isMandatory,
            TargetScope = "{\"type\":\"SCHOOL\"}",
            Whitelists = []
        };
    }

    [Fact]
    public async Task RegisterAsync_OverlappingActivity_ThrowsConflict()
    {
        SetupStudent();
        var activity = BuildOpenActivity();
        _repo.Setup(x => x.GetActivityForUpdateAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(activity);
        _repo.Setup(x => x.FindOverlappingActivityTitleAsync(_studentId, activity.Id, activity.StartTime, activity.EndTime, It.IsAny<CancellationToken>()))
            .ReturnsAsync("Hoạt động A");

        await Assert.ThrowsAsync<ConflictException>(() => _sut.RegisterAsync(activity.Id));
    }

    [Fact]
    public async Task RegisterAsync_EarlyAccessWindow_NonWhitelistBlockedWith403_WhitelistAllowed()
    {
        var now = DateTimeOffset.UtcNow;
        var activity = BuildOpenActivity();
        activity.Status = "UPCOMING";
        activity.RegistrationOpenAt = now.AddHours(6);
        activity.RegistrationCloseAt = now.AddDays(2);
        activity.Whitelists.Add(new ActivityWhitelist
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            RuleType = "COHORT",
            TargetValue = "K23",
            EarlyAccessStartAt = now.AddHours(-1),
            IsSeparateQuota = false
        });
        _repo.Setup(x => x.GetActivityForUpdateAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(activity);
        _repo.Setup(x => x.CountNormalRegisteredAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(0);

        // K24 student -> 403 Forbidden
        var k24Id = Guid.NewGuid();
        SetupStudent(userId: k24Id, cohort: "K24");
        await Assert.ThrowsAsync<ForbiddenException>(() => _sut.RegisterAsync(activity.Id));

        // K23 student -> 201 Created (REGISTERED)
        SetupStudent(userId: _studentId, cohort: "K23");
        var res = await _sut.RegisterAsync(activity.Id);
        Assert.Equal("REGISTERED", res.Status);
        Assert.Equal("NORMAL", res.RegistrationType);
    }

    [Fact]
    public async Task RegisterAsync_SeparateQuota_BypassesMainPoolAndRespectsSeparateLimit()
    {
        SetupStudent();
        var activity = BuildOpenActivity(maxParticipants: 100);
        activity.Whitelists.Add(new ActivityWhitelist
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            RuleType = "COHORT",
            TargetValue = "K23",
            IsSeparateQuota = true,
            SeparateQuotaLimit = 10
        });
        _repo.Setup(x => x.GetActivityForUpdateAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(activity);
        _repo.Setup(x => x.CountNormalRegisteredAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(100);
        _repo.Setup(x => x.CountSeparateQuotaRegisteredAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(9);

        var ok = await _sut.RegisterAsync(activity.Id);
        Assert.Equal("WHITELIST_SEPARATE", ok.RegistrationType);
        Assert.Equal("REGISTERED", ok.Status);

        // 11th student when 10/10 reached -> 409 Conflict
        _repo.Setup(x => x.CountSeparateQuotaRegisteredAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(10);
        await Assert.ThrowsAsync<ConflictException>(() => _sut.RegisterAsync(activity.Id));
    }

    [Fact]
    public async Task RegisterAsync_ReactivatesCancelledRegistrationWithoutDuplicateInsert()
    {
        SetupStudent();
        var activity = BuildOpenActivity();
        var existing = new ActivityRegistration
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            UserId = _studentId,
            Status = "CANCELLED",
            RegistrationType = "NORMAL",
            CancelReason = "Bận đột xuất"
        };
        _repo.Setup(x => x.GetActivityForUpdateAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(activity);
        _repo.Setup(x => x.GetRegistrationAsync(activity.Id, _studentId, It.IsAny<CancellationToken>())).ReturnsAsync(existing);
        _repo.Setup(x => x.CountNormalRegisteredAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(10);

        var res = await _sut.RegisterAsync(activity.Id);

        Assert.Equal(existing.Id, res.RegistrationId);
        Assert.Equal("REGISTERED", existing.Status);
        Assert.Null(existing.CancelReason);
        _regRepo.Verify(x => x.AddAsync(It.IsAny<ActivityRegistration>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task CancelOwnAsync_PromotesFirstNonOverlappingWaitlistStudentFifo()
    {
        SetupStudent();
        var activity = BuildOpenActivity();
        var myReg = new ActivityRegistration
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            UserId = _studentId,
            RegistrationType = "NORMAL",
            Status = "REGISTERED"
        };
        var waitB = new ActivityRegistration
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            UserId = Guid.NewGuid(),
            RegistrationType = "NORMAL",
            Status = "WAITLISTED",
            RegisteredAt = DateTimeOffset.UtcNow.AddMinutes(-10)
        };
        var waitC = new ActivityRegistration
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            UserId = Guid.NewGuid(),
            RegistrationType = "NORMAL",
            Status = "WAITLISTED",
            RegisteredAt = DateTimeOffset.UtcNow.AddMinutes(-5)
        };

        _repo.Setup(x => x.GetActivityForUpdateAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(activity);
        _repo.Setup(x => x.GetRegistrationAsync(activity.Id, _studentId, It.IsAny<CancellationToken>())).ReturnsAsync(myReg);
        _repo.Setup(x => x.GetWaitlistQueueAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync([waitB, waitC]);
        _repo.Setup(x => x.FindOverlappingActivityTitleAsync(waitB.UserId, activity.Id, activity.StartTime, activity.EndTime, It.IsAny<CancellationToken>()))
            .ReturnsAsync("Trùng giờ");
        _repo.Setup(x => x.FindOverlappingActivityTitleAsync(waitC.UserId, activity.Id, activity.StartTime, activity.EndTime, It.IsAny<CancellationToken>()))
            .ReturnsAsync((string?)null);

        await _sut.CancelOwnAsync(activity.Id);

        Assert.Equal("CANCELLED", myReg.Status);
        Assert.Equal("WAITLISTED", waitB.Status);
        Assert.Equal("REGISTERED", waitC.Status);
        _realtime.Verify(x => x.PublishToUserAsync(waitC.UserId, "WaitlistPromoted", It.IsAny<object>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task CancelOwnAsync_AfterRegistrationCloseAt_ThrowsConflict()
    {
        SetupStudent();
        var activity = BuildOpenActivity();
        activity.RegistrationCloseAt = DateTimeOffset.UtcNow.AddMinutes(-5);
        var myReg = new ActivityRegistration
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            UserId = _studentId,
            RegistrationType = "NORMAL",
            Status = "REGISTERED"
        };
        _repo.Setup(x => x.GetActivityForUpdateAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(activity);
        _repo.Setup(x => x.GetRegistrationAsync(activity.Id, _studentId, It.IsAny<CancellationToken>())).ReturnsAsync(myReg);

        await Assert.ThrowsAsync<ConflictException>(() => _sut.CancelOwnAsync(activity.Id));
    }

    [Fact]
    public async Task SubmitCancelRequestAsync_MandatoryActivityPast24Hours_ThrowsBadRequest()
    {
        SetupStudent();
        var activity = BuildOpenActivity(isMandatory: true);
        activity.EndTime = DateTimeOffset.UtcNow.AddHours(-25);
        activity.Status = "ENDED";
        var myReg = new ActivityRegistration
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            UserId = _studentId,
            RegistrationType = "MANDATORY",
            Status = "ABSENT"
        };
        _repo.Setup(x => x.GetActivityWithWhitelistsAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(activity);
        _repo.Setup(x => x.GetRegistrationAsync(activity.Id, _studentId, It.IsAny<CancellationToken>())).ReturnsAsync(myReg);

        await Assert.ThrowsAsync<BadRequestException>(() =>
            _sut.SubmitCancelRequestAsync(activity.Id, new CancelRequestDto("Bị bệnh", ["evidences/a/b/c.jpg"])));
    }

    [Fact]
    public async Task ReviewCancelRequestAsync_ApprovedMandatory_SetsExcusedAndRevokesAbsentWarning()
    {
        SetupOrganizer();
        var activity = BuildOpenActivity(isMandatory: true);
        var reg = new ActivityRegistration
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            UserId = _studentId,
            RegistrationType = "MANDATORY",
            Status = "CANCEL_PENDING"
        };
        _repo.Setup(x => x.GetActivityWithWhitelistsAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(activity);
        _repo.Setup(x => x.GetRegistrationByIdAsync(activity.Id, reg.Id, It.IsAny<CancellationToken>())).ReturnsAsync(reg);

        var result = await _sut.ReviewCancelRequestAsync(activity.Id, reg.Id, new CancelReviewRequest(true, "Đã xác nhận giấy khám bệnh"));

        Assert.Equal("EXCUSED", result.Status);
        _repo.Verify(x => x.RevokeAbsentWarningsAsync(activity.Id, _studentId, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task RemoveStudentAsync_OrganizerKicksStudentWithReason_CancelsAuditsAndNotifies()
    {
        SetupOrganizer();
        var activity = BuildOpenActivity();
        var reg = new ActivityRegistration
        {
            Id = Guid.NewGuid(),
            ActivityId = activity.Id,
            UserId = _studentId,
            RegistrationType = "NORMAL",
            Status = "REGISTERED"
        };
        _repo.Setup(x => x.GetActivityForUpdateAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync(activity);
        _repo.Setup(x => x.GetRegistrationByIdAsync(activity.Id, reg.Id, It.IsAny<CancellationToken>())).ReturnsAsync(reg);
        _repo.Setup(x => x.GetWaitlistQueueAsync(activity.Id, It.IsAny<CancellationToken>())).ReturnsAsync([]);

        await _sut.RemoveStudentAsync(activity.Id, reg.Id, new RemoveRegistrationRequest("Không đủ điều kiện sức khỏe"));

        Assert.Equal("CANCELLED", reg.Status);
        Assert.Equal("Không đủ điều kiện sức khỏe", reg.CancelReason);
        _audit.Verify(x => x.WriteAsync(_organizerId, "REGISTRATION_REMOVE", "ActivityRegistration", reg.Id.ToString(), It.IsAny<object?>(), It.IsAny<object?>(), null, It.IsAny<CancellationToken>()), Times.Once);
        _realtime.Verify(x => x.PublishToUserAsync(_studentId, "RegistrationRemoved", It.IsAny<object>(), It.IsAny<CancellationToken>()), Times.Once);
    }
}
