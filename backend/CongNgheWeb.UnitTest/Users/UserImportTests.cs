using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Users.DTOs;
using CongNgheWeb.Application.Features.Users.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Users;

public sealed class UserImportTests
{
    private readonly Mock<IUserManagementRepository> _userRepo = new();
    private readonly Mock<IAuthRepository> _authRepo = new();
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IRepository<User>> _userGenericRepo = new();
    private readonly Mock<IRepository<UserRole>> _userRoleGenericRepo = new();
    private readonly Mock<IPasswordHasher> _hasher = new();
    private readonly Mock<IDefaultPasswordGenerator> _pwdGen = new();
    private readonly Mock<IStudentImportParser> _parser = new();
    private readonly Mock<IPermissionCacheInvalidator> _cacheInvalidator = new();
    private readonly Mock<IMandatoryAssignmentService> _mandatoryService = new();
    private readonly Mock<IAuditWriter> _auditWriter = new();
    private readonly Mock<ICurrentUserService> _currentUser = new();
    private readonly Mock<IAppTransaction> _tx = new();
    private readonly UserManagementService _sut;

    public UserImportTests()
    {
        _uow.Setup(x => x.Repository<User>()).Returns(_userGenericRepo.Object);
        _uow.Setup(x => x.Repository<UserRole>()).Returns(_userRoleGenericRepo.Object);
        _uow.Setup(x => x.BeginTransactionAsync(It.IsAny<CancellationToken>())).ReturnsAsync(_tx.Object);
        _uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);
        _hasher.Setup(x => x.Hash(It.IsAny<string>())).Returns<string>(p => $"hashed:{p}");
        _currentUser.Setup(x => x.IsSchoolWideAdmin).Returns(true);
        _currentUser.Setup(x => x.HasPermission(It.IsAny<string>())).Returns(true);

        _sut = new UserManagementService(
            _userRepo.Object,
            _authRepo.Object,
            _uow.Object,
            _hasher.Object,
            _pwdGen.Object,
            _parser.Object,
            _cacheInvalidator.Object,
            _mandatoryService.Object,
            _auditWriter.Object,
            _currentUser.Object);
    }

    [Fact]
    public async Task ImportStudentsAsync_DuplicateEmailAndMssv_ReportsRowLevelErrorsAndImportsValidRows()
    {
        var classId = Guid.NewGuid();
        var facultyId = Guid.NewGuid();
        var cohortId = Guid.NewGuid();
        var studentRoleId = Guid.NewGuid();

        _userRepo.Setup(x => x.GetClassWithRelationsByIdAsync(classId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ClassRoom
            {
                Id = classId,
                Code = "DHCNTT23A",
                FacultyId = facultyId,
                CohortId = cohortId,
                Faculty = new Faculty { Id = facultyId, Code = "Cnkt", Name = "CNKT" },
                Cohort = new Cohort { Id = cohortId, Code = "K23", Name = "K23", AdmissionYear = 2023 }
            });
        _userRepo.Setup(x => x.GetRoleByCodeAsync("STUDENT", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Role { Id = studentRoleId, Code = "STUDENT", Name = "Sinh viên", ScopeType = "SELF", IsSystem = true });

        _parser.Setup(x => x.Parse(It.IsAny<Stream>(), "students.xlsx"))
            .Returns([
                new StudentImportRow(2, "0023400001", "Nguyễn Văn A", "a@dthu.edu.vn", "0901111111", "Đồng Tháp"),
                new StudentImportRow(4, "0023400002", "Trần Thị B", "dup@dthu.edu.vn", null, null),
                new StudentImportRow(7, "0023499999", "Lê Văn C", "c@dthu.edu.vn", null, null)
            ]);

        _userRepo.Setup(x => x.GetExistingEmailsAsync(It.IsAny<IEnumerable<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "dup@dthu.edu.vn" });
        _userRepo.Setup(x => x.GetExistingStudentCodesAsync(It.IsAny<IEnumerable<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "0023499999" });

        _pwdGen.Setup(x => x.GenerateByMode("MSSV_AT_FACULTY", "0023400001", "Cnkt"))
            .Returns("0023400001@Cnkt");

        using var ms = new MemoryStream();
        var result = await _sut.ImportStudentsAsync(ms, "students.xlsx", classId, "MSSV_AT_FACULTY", Guid.NewGuid());

        Assert.Equal(1, result.ImportedCount);
        Assert.Equal(2, result.FailedCount);
        Assert.Contains(result.Errors, e => e.RowNumber == 4);
        Assert.Contains(result.Errors, e => e.RowNumber == 7);
        Assert.Single(result.GeneratedCredentials);
        Assert.Equal("0023400001@Cnkt", result.GeneratedCredentials[0].TemporaryPassword);
        _mandatoryService.Verify(
            x => x.AssignForNewStudentsAsync(It.Is<IReadOnlyCollection<Guid>>(ids => ids.Count == 1), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task SetLockStatusAsync_AdminSelfLock_ThrowsConflict()
    {
        var adminId = Guid.NewGuid();
        _userRepo.Setup(x => x.GetActiveUserByIdAsync(adminId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = adminId, Email = "admin@dthu.edu.vn", FullName = "Admin" });

        await Assert.ThrowsAsync<ConflictException>(() =>
            _sut.SetLockStatusAsync(adminId, new LockUserRequest(true), adminId));
    }

    [Fact]
    public async Task DeleteUserAsync_AdminSelfDelete_ThrowsConflict()
    {
        var adminId = Guid.NewGuid();
        _userRepo.Setup(x => x.GetActiveUserByIdAsync(adminId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = adminId, Email = "admin@dthu.edu.vn", FullName = "Admin" });

        await Assert.ThrowsAsync<ConflictException>(() => _sut.DeleteUserAsync(adminId, adminId));
    }

    [Fact]
    public async Task DeleteUserAsync_LastActiveAdmin_ThrowsConflict()
    {
        var targetAdminId = Guid.NewGuid();
        var actorId = Guid.NewGuid();
        _userRepo.Setup(x => x.GetActiveUserByIdAsync(targetAdminId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = targetAdminId, Email = "admin@dthu.edu.vn", FullName = "Admin" });
        _userRepo.Setup(x => x.UserHasRoleCodeAsync(targetAdminId, "ADMIN", It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _userRepo.Setup(x => x.CountActiveAdminUsersExcludingAsync(targetAdminId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);

        await Assert.ThrowsAsync<ConflictException>(() => _sut.DeleteUserAsync(targetAdminId, actorId));
    }

    [Fact]
    public async Task DeleteUserAsync_OtherUser_SoftDeletesRevokesTokensAndInvalidatesCache()
    {
        var targetId = Guid.NewGuid();
        var actorId = Guid.NewGuid();
        var user = new User { Id = targetId, Email = "sv@dthu.edu.vn", FullName = "SV", IsDeleted = false };

        _userRepo.Setup(x => x.GetActiveUserByIdAsync(targetId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _userRepo.Setup(x => x.UserHasRoleCodeAsync(targetId, "ADMIN", It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        await _sut.DeleteUserAsync(targetId, actorId);

        Assert.True(user.IsDeleted);
        Assert.NotNull(user.DeletedAt);
        _authRepo.Verify(x => x.RevokeAllUserRefreshTokensAsync(targetId, It.IsAny<DateTimeOffset>(), It.IsAny<CancellationToken>()), Times.Once);
        _cacheInvalidator.Verify(x => x.InvalidateUser(targetId), Times.Once);
    }
}
