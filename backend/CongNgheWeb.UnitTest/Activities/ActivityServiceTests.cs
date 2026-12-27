using System.Text.Json;
using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Activities.DTOs;
using CongNgheWeb.Application.Features.Activities.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Activities;

public sealed class ActivityServiceTests
{
    private readonly Mock<IActivityRepository> _activityRepo = new();
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IRepository<Activity>> _genericActivityRepo = new();
    private readonly Mock<ICurrentUserService> _currentUser = new();
    private readonly Mock<IRealtimePublisher> _realtime = new();
    private readonly Mock<IAuditWriter> _audit = new();
    private readonly Mock<IMandatoryAssignmentService> _mandatory = new();
    private readonly Guid _facultyA = Guid.NewGuid();
    private readonly Guid _facultyB = Guid.NewGuid();
    private readonly Guid _semesterId = Guid.NewGuid();
    private readonly Guid _categoryId = Guid.NewGuid();
    private readonly Guid _userId = Guid.NewGuid();

    private readonly ActivityService _sut;

    public ActivityServiceTests()
    {
        _uow.Setup(x => x.Repository<Activity>()).Returns(_genericActivityRepo.Object);
        _uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);
        _activityRepo.Setup(x => x.FacultyExistsAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync(true);
        _activityRepo.Setup(x => x.SemesterExistsAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync(true);
        _activityRepo.Setup(x => x.CategoryExistsAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync(true);

        _sut = new ActivityService(
            _activityRepo.Object,
            _uow.Object,
            _currentUser.Object,
            _realtime.Object,
            _audit.Object,
            _mandatory.Object);
    }

    private void SetupUser(string[] roles, Guid[]? facultyScopes = null, bool isSchoolWideAdmin = false, Guid? userId = null)
    {
        var uid = userId ?? _userId;
        var scopeSet = new HashSet<Guid>(facultyScopes ?? []);
        _currentUser.SetupGet(x => x.UserId).Returns(uid);
        _currentUser.SetupGet(x => x.IsAuthenticated).Returns(true);
        _currentUser.SetupGet(x => x.Roles).Returns(new HashSet<string>(roles, StringComparer.OrdinalIgnoreCase));
        _currentUser.SetupGet(x => x.FacultyScopes).Returns(scopeSet);
        _currentUser.SetupGet(x => x.IsSchoolWideAdmin).Returns(isSchoolWideAdmin);
        _currentUser.Setup(x => x.CanManageFaculty(It.IsAny<Guid>()))
            .Returns((Guid fid) => isSchoolWideAdmin || scopeSet.Contains(fid));
    }

    private CreateActivityRequest BuildValidCreateRequest(
        Guid? facultyId = null,
        bool isDraft = false,
        bool isMandatory = false,
        DateTimeOffset? regOpen = null,
        DateTimeOffset? regClose = null,
        DateTimeOffset? start = null,
        DateTimeOffset? end = null,
        double lat = 10.456789,
        double lng = 105.634567,
        int radius = 100,
        decimal days = 0.5m,
        int maxParticipants = 100)
    {
        var now = DateTimeOffset.UtcNow;
        var openAt = regOpen ?? now.AddDays(1);
        var closeAt = regClose ?? now.AddDays(5);
        var startAt = start ?? now.AddDays(6);
        var endAt = end ?? now.AddDays(6).AddHours(4);

        return new CreateActivityRequest(
            Title: "Ngày Chủ nhật xanh",
            Description: "Dọn vệ sinh khuôn viên",
            CoverImageUrl: "covers/test/banner.jpg",
            FacultyId: facultyId,
            OrganizerUnitName: "Đoàn Khoa CNTT",
            SemesterId: _semesterId,
            CategoryId: _categoryId,
            LocationName: "Sân chính Khu A",
            Latitude: lat,
            Longitude: lng,
            GeofenceRadiusMeters: radius,
            StartTime: startAt,
            EndTime: endAt,
            RegistrationOpenAt: openAt,
            RegistrationCloseAt: closeAt,
            MaxParticipants: maxParticipants,
            SocialWorkDays: days,
            IsMandatory: isMandatory,
            IsDraft: isDraft,
            TargetScope: JsonDocument.Parse("{\"type\":\"SCHOOL\"}").RootElement,
            Whitelists:
            [
                new ActivityWhitelistInput("COHORT", "K23", openAt.AddHours(-12), false, null)
            ]);
    }

    [Fact]
    public async Task CreateAsync_StaffCreatesNonDraft_ReturnsPendingStatus()
    {
        SetupUser(["STAFF"], [_facultyA]);
        var req = BuildValidCreateRequest(facultyId: _facultyA, isDraft: false);

        var result = await _sut.CreateAsync(req);

        Assert.Equal("PENDING", result.Status);
        Assert.Null(result.ApprovedBy);
        _mandatory.Verify(x => x.AssignForActivityAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task CreateAsync_StaffCreatesDraft_ReturnsDraftStatus()
    {
        SetupUser(["STAFF"], [_facultyA]);
        var req = BuildValidCreateRequest(facultyId: _facultyA, isDraft: true);

        var result = await _sut.CreateAsync(req);

        Assert.Equal("DRAFT", result.Status);
    }

    [Fact]
    public async Task CreateAsync_OrganizerCreatesNonDraftMandatory_PublishesImmediatelyAndAssignsMandatory()
    {
        SetupUser(["ORGANIZER"], [_facultyA]);
        var now = DateTimeOffset.UtcNow;
        var req = BuildValidCreateRequest(
            facultyId: _facultyA,
            isDraft: false,
            isMandatory: true,
            regOpen: now.AddHours(-1),
            regClose: now.AddDays(2),
            start: now.AddDays(3),
            end: now.AddDays(3).AddHours(2));

        var result = await _sut.CreateAsync(req);

        Assert.Equal("REGISTRATION_OPEN", result.Status);
        Assert.Equal(_userId, result.ApprovedBy);
        _mandatory.Verify(x => x.AssignForActivityAsync(result.Id, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task CreateAsync_AdminCreatesUpcoming_PublishesAsUpcoming()
    {
        SetupUser(["ADMIN"], isSchoolWideAdmin: true);
        var req = BuildValidCreateRequest(facultyId: _facultyA, isDraft: false);

        var result = await _sut.CreateAsync(req);

        Assert.Equal("UPCOMING", result.Status);
    }

    [Fact]
    public async Task CreateAsync_StaffOutsideFacultyScope_ThrowsForbidden()
    {
        SetupUser(["STAFF"], [_facultyA]);
        var req = BuildValidCreateRequest(facultyId: _facultyB, isDraft: false);

        await Assert.ThrowsAsync<ForbiddenException>(() => _sut.CreateAsync(req));
    }

    [Theory]
    [InlineData(95, 105, 100, 0.5)]
    [InlineData(10, 185, 100, 0.5)]
    [InlineData(10, 105, 0, 0.5)]
    [InlineData(10, 105, 100, 0)]
    public async Task CreateAsync_InvalidCoordinatesRadiusOrDays_ThrowsBadRequest(double lat, double lng, int radius, double days)
    {
        SetupUser(["ADMIN"], isSchoolWideAdmin: true);
        var req = BuildValidCreateRequest(facultyId: _facultyA, lat: lat, lng: lng, radius: radius, days: (decimal)days);

        await Assert.ThrowsAsync<BadRequestException>(() => _sut.CreateAsync(req));
    }

    [Fact]
    public async Task CreateAsync_InvalidTimeRange_ThrowsBadRequest()
    {
        SetupUser(["ADMIN"], isSchoolWideAdmin: true);
        var now = DateTimeOffset.UtcNow;
        var req = BuildValidCreateRequest(
            facultyId: _facultyA,
            regOpen: now.AddDays(5),
            regClose: now.AddDays(2),
            start: now.AddDays(6),
            end: now.AddDays(7));

        await Assert.ThrowsAsync<BadRequestException>(() => _sut.CreateAsync(req));
    }

    [Fact]
    public async Task UpdateAsync_StaffFromOtherFaculty_ThrowsForbidden()
    {
        SetupUser(["STAFF"], [_facultyA]);
        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            FacultyId = _facultyB,
            Status = "PENDING",
            StartTime = DateTimeOffset.UtcNow.AddDays(5),
            EndTime = DateTimeOffset.UtcNow.AddDays(5).AddHours(2),
            SocialWorkDays = 0.5m,
            MaxParticipants = 100,
            CreatedBy = Guid.NewGuid()
        };
        _activityRepo.Setup(x => x.GetByIdWithDetailsAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activity);

        var req = new UpdateActivityRequest(
            "Updated", null, null, _facultyB, null, _semesterId, _categoryId,
            "Loc", 10, 105, 100, activity.StartTime, activity.EndTime,
            DateTimeOffset.UtcNow.AddDays(1), DateTimeOffset.UtcNow.AddDays(4),
            100, 0.5m, false, null, null);

        await Assert.ThrowsAsync<ForbiddenException>(() => _sut.UpdateAsync(activity.Id, req));
    }

    [Fact]
    public async Task UpdateAsync_ExternalOrganizerEditingOtherExternalActivity_ThrowsForbidden()
    {
        SetupUser(["EXTERNAL"]);
        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            FacultyId = null,
            Status = "UPCOMING",
            StartTime = DateTimeOffset.UtcNow.AddDays(5),
            EndTime = DateTimeOffset.UtcNow.AddDays(5).AddHours(2),
            SocialWorkDays = 0.5m,
            MaxParticipants = 100,
            CreatedBy = Guid.NewGuid()
        };
        _activityRepo.Setup(x => x.GetByIdWithDetailsAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activity);

        var req = new UpdateActivityRequest(
            "Updated", null, null, null, "External B", _semesterId, _categoryId,
            "Loc", 10, 105, 100, activity.StartTime, activity.EndTime,
            DateTimeOffset.UtcNow.AddDays(1), DateTimeOffset.UtcNow.AddDays(4),
            100, 0.5m, false, null, null);

        await Assert.ThrowsAsync<ForbiddenException>(() => _sut.UpdateAsync(activity.Id, req));
    }

    [Fact]
    public async Task UpdateAsync_ChangingDaysOrTimeWhenInProgress_ThrowsConflict()
    {
        SetupUser(["ADMIN"], isSchoolWideAdmin: true);
        var start = DateTimeOffset.UtcNow.AddHours(-1);
        var end = DateTimeOffset.UtcNow.AddHours(3);
        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            FacultyId = _facultyA,
            Status = "IN_PROGRESS",
            StartTime = start,
            EndTime = end,
            RegistrationOpenAt = start.AddDays(-5),
            RegistrationCloseAt = start.AddDays(-1),
            SocialWorkDays = 0.5m,
            MaxParticipants = 100,
            CreatedBy = _userId
        };
        _activityRepo.Setup(x => x.GetByIdWithDetailsAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activity);

        var req = new UpdateActivityRequest(
            "Title", null, null, _facultyA, null, _semesterId, _categoryId,
            "Loc", 10, 105, 100, start, end,
            activity.RegistrationOpenAt, activity.RegistrationCloseAt,
            100, 1.0m, false, null, null);

        await Assert.ThrowsAsync<ConflictException>(() => _sut.UpdateAsync(activity.Id, req));
    }

    [Fact]
    public async Task UpdateAsync_MaxParticipantsLessThanRegisteredCount_ThrowsConflict()
    {
        SetupUser(["ADMIN"], isSchoolWideAdmin: true);
        var start = DateTimeOffset.UtcNow.AddDays(5);
        var end = start.AddHours(3);
        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            FacultyId = _facultyA,
            Status = "REGISTRATION_OPEN",
            StartTime = start,
            EndTime = end,
            RegistrationOpenAt = DateTimeOffset.UtcNow.AddDays(-1),
            RegistrationCloseAt = DateTimeOffset.UtcNow.AddDays(3),
            SocialWorkDays = 0.5m,
            MaxParticipants = 100,
            CreatedBy = _userId
        };
        _activityRepo.Setup(x => x.GetByIdWithDetailsAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activity);
        _activityRepo.Setup(x => x.GetActiveRegisteredCountAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(50);

        var req = new UpdateActivityRequest(
            "Title", null, null, _facultyA, null, _semesterId, _categoryId,
            "Loc", 10, 105, 100, start, end,
            activity.RegistrationOpenAt, activity.RegistrationCloseAt,
            40, 0.5m, false, null, null);

        await Assert.ThrowsAsync<ConflictException>(() => _sut.UpdateAsync(activity.Id, req));
    }

    [Fact]
    public async Task DeleteAsync_EndedActivity_ThrowsConflict()
    {
        SetupUser(["ADMIN"], isSchoolWideAdmin: true);
        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            FacultyId = _facultyA,
            Status = "ENDED",
            CreatedBy = _userId
        };
        _activityRepo.Setup(x => x.GetByIdWithDetailsAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activity);

        await Assert.ThrowsAsync<ConflictException>(() => _sut.DeleteAsync(activity.Id));
        _genericActivityRepo.Verify(x => x.Remove(It.IsAny<Activity>()), Times.Never);
    }

    [Fact]
    public async Task ApproveAsync_OrganizerDifferentFaculty_ThrowsForbidden()
    {
        SetupUser(["ORGANIZER"], [_facultyA]);
        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            FacultyId = _facultyB,
            Status = "PENDING",
            StartTime = DateTimeOffset.UtcNow.AddDays(5),
            EndTime = DateTimeOffset.UtcNow.AddDays(5).AddHours(2),
            CreatedBy = Guid.NewGuid()
        };
        _activityRepo.Setup(x => x.GetByIdWithDetailsAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activity);

        await Assert.ThrowsAsync<ForbiddenException>(() => _sut.ApproveAsync(activity.Id));
    }

    [Fact]
    public async Task RejectThenSubmitAsync_ResubmitsToPendingAndClearsRejectionReason()
    {
        var staffId = Guid.NewGuid();
        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            FacultyId = _facultyA,
            Status = "PENDING",
            StartTime = DateTimeOffset.UtcNow.AddDays(5),
            EndTime = DateTimeOffset.UtcNow.AddDays(5).AddHours(2),
            CreatedBy = staffId
        };
        _activityRepo.Setup(x => x.GetByIdWithDetailsAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activity);

        SetupUser(["ORGANIZER"], [_facultyA]);
        var rejected = await _sut.RejectAsync(activity.Id, new RejectActivityRequest("Thiếu kế hoạch an toàn"));
        Assert.Equal("REJECTED", rejected.Status);
        Assert.Equal("Thiếu kế hoạch an toàn", rejected.RejectionReason);

        SetupUser(["STAFF"], [_facultyA], userId: staffId);
        var resubmitted = await _sut.SubmitAsync(activity.Id);
        Assert.Equal("PENDING", resubmitted.Status);
        Assert.Null(resubmitted.RejectionReason);
    }

    [Fact]
    public async Task CancelAsync_CancelsAllActiveRegistrationsAndPublishesRealtimeNotifications()
    {
        SetupUser(["ADMIN"], isSchoolWideAdmin: true);
        var student1 = Guid.NewGuid();
        var student2 = Guid.NewGuid();
        var activity = new Activity
        {
            Id = Guid.NewGuid(),
            Title = "Chiến dịch Mùa hè xanh",
            FacultyId = _facultyA,
            Status = "REGISTRATION_OPEN",
            CreatedBy = _userId
        };
        var regs = new List<ActivityRegistration>
        {
            new() { Id = Guid.NewGuid(), ActivityId = activity.Id, UserId = student1, Status = "REGISTERED" },
            new() { Id = Guid.NewGuid(), ActivityId = activity.Id, UserId = student2, Status = "WAITLISTED" }
        };
        _activityRepo.Setup(x => x.GetByIdWithDetailsAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(activity);
        _activityRepo.Setup(x => x.GetRegistrationsToCancelAsync(activity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(regs);

        var result = await _sut.CancelAsync(activity.Id, new CancelActivityRequest("Thời tiết xấu"));

        Assert.Equal("CANCELLED", result.Status);
        Assert.Equal("Thời tiết xấu", result.CancellationReason);
        Assert.All(regs, r => Assert.Equal("CANCELLED", r.Status));
        _realtime.Verify(x => x.PublishToUserAsync(student1, "ActivityCancelled", It.IsAny<object>(), It.IsAny<CancellationToken>()), Times.Once);
        _realtime.Verify(x => x.PublishToUserAsync(student2, "ActivityCancelled", It.IsAny<object>(), It.IsAny<CancellationToken>()), Times.Once);
        _realtime.Verify(x => x.PublishToActivityAsync(activity.Id, "ActivityCancelled", It.IsAny<object>(), It.IsAny<CancellationToken>()), Times.Once);
    }
}
