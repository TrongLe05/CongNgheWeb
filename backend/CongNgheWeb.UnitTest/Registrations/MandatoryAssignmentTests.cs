using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Registrations.DTOs;
using CongNgheWeb.Application.Features.Registrations.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Registrations;

public sealed class MandatoryAssignmentTests
{
    private readonly Mock<IRegistrationRepository> _repo = new();
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IRepository<ActivityRegistration>> _regRepo = new();
    private readonly Mock<IRealtimePublisher> _realtime = new();
    private readonly MandatoryAssignmentService _sut;

    public MandatoryAssignmentTests()
    {
        _uow.Setup(x => x.Repository<ActivityRegistration>()).Returns(_regRepo.Object);
        _uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);
        _sut = new MandatoryAssignmentService(_repo.Object, _uow.Object, _realtime.Object);
    }

    [Fact]
    public async Task AssignForActivityAsync_AssignsMatchingScopeAndAutoCancelsOverlappingNonMandatory()
    {
        var facultyCntt = Guid.NewGuid();
        var facultyKinhTe = Guid.NewGuid();
        var studentCntt = Guid.NewGuid();
        var studentKinhTe = Guid.NewGuid();

        var now = DateTimeOffset.UtcNow;
        var mandatoryActivity = new Activity
        {
            Id = Guid.NewGuid(),
            Title = "Sinh hoạt Công dân Đầu khóa",
            FacultyId = facultyCntt,
            IsMandatory = true,
            Status = "UPCOMING",
            StartTime = now.AddDays(3),
            EndTime = now.AddDays(3).AddHours(3),
            TargetScope = $"{{\"type\":\"FACULTY\",\"facultyIds\":[\"{facultyCntt}\"]}}"
        };

        var overlappingReg = new ActivityRegistration
        {
            Id = Guid.NewGuid(),
            ActivityId = Guid.NewGuid(),
            UserId = studentCntt,
            RegistrationType = "NORMAL",
            Status = "REGISTERED",
            Activity = new Activity { Id = Guid.NewGuid(), Title = "Hoạt động tự chọn A", IsMandatory = false }
        };

        var addedRegs = new List<ActivityRegistration>();
        _regRepo.Setup(x => x.AddAsync(It.IsAny<ActivityRegistration>(), It.IsAny<CancellationToken>()))
            .Callback<ActivityRegistration, CancellationToken>((r, _) => addedRegs.Add(r))
            .Returns(Task.CompletedTask);

        _repo.Setup(x => x.GetActivityWithWhitelistsAsync(mandatoryActivity.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(mandatoryActivity);
        _repo.Setup(x => x.GetActiveStudentsAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync([
                new UserRegistrationContext(studentCntt, "SV01", "a@dthu.edu.vn", facultyCntt, "CNTT", null, null, null, "K23", new HashSet<string>(["STUDENT"])),
                new UserRegistrationContext(studentKinhTe, "SV02", "b@dthu.edu.vn", facultyKinhTe, "KT", null, null, null, "K23", new HashSet<string>(["STUDENT"]))
            ]);
        _repo.Setup(x => x.GetOverlappingNonMandatoryRegistrationsAsync(studentCntt, mandatoryActivity.Id, mandatoryActivity.StartTime, mandatoryActivity.EndTime, It.IsAny<CancellationToken>()))
            .ReturnsAsync([overlappingReg]);

        await _sut.AssignForActivityAsync(mandatoryActivity.Id);

        Assert.Single(addedRegs);
        Assert.Equal(studentCntt, addedRegs[0].UserId);
        Assert.Equal("MANDATORY", addedRegs[0].RegistrationType);
        Assert.Equal("REGISTERED", addedRegs[0].Status);

        Assert.Equal("CANCELLED", overlappingReg.Status);
        _realtime.Verify(x => x.PublishToUserAsync(studentCntt, "MandatoryConflictCancelled", It.IsAny<object>(), It.IsAny<CancellationToken>()), Times.Once);
        _realtime.Verify(x => x.PublishToUserAsync(studentCntt, "MandatoryActivityAssigned", It.IsAny<object>(), It.IsAny<CancellationToken>()), Times.Once);
        _realtime.Verify(x => x.PublishToUserAsync(studentKinhTe, It.IsAny<string>(), It.IsAny<object>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task AssignForNewStudentsAsync_AssignsUpcomingMandatoryActivitiesMatchingNewStudent()
    {
        var facultyCntt = Guid.NewGuid();
        var newStudentId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        var mandatoryActivity = new Activity
        {
            Id = Guid.NewGuid(),
            Title = "Tuần lễ Sinh hoạt Công dân",
            IsMandatory = true,
            Status = "UPCOMING",
            StartTime = now.AddDays(5),
            EndTime = now.AddDays(5).AddHours(2),
            TargetScope = "{\"type\":\"SCHOOL\"}"
        };

        var addedRegs = new List<ActivityRegistration>();
        _regRepo.Setup(x => x.AddAsync(It.IsAny<ActivityRegistration>(), It.IsAny<CancellationToken>()))
            .Callback<ActivityRegistration, CancellationToken>((r, _) => addedRegs.Add(r))
            .Returns(Task.CompletedTask);

        _repo.Setup(x => x.GetUpcomingMandatoryActivitiesAsync(It.IsAny<DateTimeOffset>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([mandatoryActivity]);
        _repo.Setup(x => x.GetUserContextAsync(newStudentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserRegistrationContext(newStudentId, "SV99", "new@dthu.edu.vn", facultyCntt, "CNTT", null, null, null, "K24", new HashSet<string>(["STUDENT"])));
        _repo.Setup(x => x.GetOverlappingNonMandatoryRegistrationsAsync(newStudentId, mandatoryActivity.Id, mandatoryActivity.StartTime, mandatoryActivity.EndTime, It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        await _sut.AssignForNewStudentsAsync([newStudentId]);

        Assert.Single(addedRegs);
        Assert.Equal(mandatoryActivity.Id, addedRegs[0].ActivityId);
        Assert.Equal("MANDATORY", addedRegs[0].RegistrationType);
    }
}
