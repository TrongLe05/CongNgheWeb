using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Roles.DTOs;
using CongNgheWeb.Application.Features.Roles.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Roles;

public sealed class RoleServiceTests
{
    private readonly Mock<IRoleRepository> _roleRepo = new();
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IRepository<Role>> _roleGenericRepo = new();
    private readonly Mock<IPermissionCacheInvalidator> _cacheInvalidator = new();
    private readonly Mock<IAuditWriter> _auditWriter = new();
    private readonly Mock<IAppTransaction> _transaction = new();
    private readonly RoleService _sut;

    public RoleServiceTests()
    {
        _uow.Setup(x => x.Repository<Role>()).Returns(_roleGenericRepo.Object);
        _uow.Setup(x => x.BeginTransactionAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(_transaction.Object);
        _uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);
        _sut = new RoleService(_roleRepo.Object, _uow.Object, _cacheInvalidator.Object, _auditWriter.Object);
    }

    [Fact]
    public async Task CreateRoleAsync_ValidCustomRole_CreatesWithIsSystemFalse()
    {
        _roleRepo.Setup(x => x.RoleCodeExistsAsync("CLUB_LEADER", null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        Role? addedRole = null;
        _roleGenericRepo.Setup(x => x.AddAsync(It.IsAny<Role>(), It.IsAny<CancellationToken>()))
            .Callback<Role, CancellationToken>((r, _) => addedRole = r)
            .Returns(Task.CompletedTask);

        var result = await _sut.CreateRoleAsync(
            new CreateRoleRequest("club_leader", "Chủ nhiệm CLB", "faculty"),
            Guid.NewGuid());

        Assert.NotNull(addedRole);
        Assert.Equal("CLUB_LEADER", addedRole!.Code);
        Assert.Equal("FACULTY", addedRole.ScopeType);
        Assert.False(addedRole.IsSystem);
        Assert.Equal("CLUB_LEADER", result.Code);
        Assert.False(result.IsSystem);
    }

    [Fact]
    public async Task CreateRoleAsync_DuplicateCode_ThrowsConflict()
    {
        _roleRepo.Setup(x => x.RoleCodeExistsAsync("CLUB_LEADER", null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await Assert.ThrowsAsync<ConflictException>(() =>
            _sut.CreateRoleAsync(new CreateRoleRequest("CLUB_LEADER", "Chủ nhiệm CLB", "FACULTY"), Guid.NewGuid()));
    }

    [Fact]
    public async Task DeleteRoleAsync_SystemRole_ThrowsConflict()
    {
        var roleId = Guid.NewGuid();
        _roleRepo.Setup(x => x.GetRoleByIdAsync(roleId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Role { Id = roleId, Code = "ADMIN", Name = "Quản trị viên", ScopeType = "SCHOOL", IsSystem = true });

        await Assert.ThrowsAsync<ConflictException>(() => _sut.DeleteRoleAsync(roleId, Guid.NewGuid()));
        _roleGenericRepo.Verify(x => x.Remove(It.IsAny<Role>()), Times.Never);
    }

    [Fact]
    public async Task DeleteRoleAsync_RoleAssignedToUsers_ThrowsConflict()
    {
        var roleId = Guid.NewGuid();
        _roleRepo.Setup(x => x.GetRoleByIdAsync(roleId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Role { Id = roleId, Code = "CLUB_LEADER", Name = "Chủ nhiệm CLB", ScopeType = "FACULTY", IsSystem = false });
        _roleRepo.Setup(x => x.CountRoleUsersAsync(roleId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(3);

        await Assert.ThrowsAsync<ConflictException>(() => _sut.DeleteRoleAsync(roleId, Guid.NewGuid()));
        _roleGenericRepo.Verify(x => x.Remove(It.IsAny<Role>()), Times.Never);
    }

    [Fact]
    public async Task UpdateRoleAsync_SystemRoleChangingCodeOrScope_ThrowsConflict()
    {
        var roleId = Guid.NewGuid();
        _roleRepo.Setup(x => x.GetRoleByIdAsync(roleId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Role { Id = roleId, Code = "STUDENT", Name = "Sinh viên", ScopeType = "SELF", IsSystem = true });

        await Assert.ThrowsAsync<ConflictException>(() =>
            _sut.UpdateRoleAsync(roleId, new UpdateRoleRequest("STUDENT_NEW", "Sinh viên", "SELF"), Guid.NewGuid()));

        await Assert.ThrowsAsync<ConflictException>(() =>
            _sut.UpdateRoleAsync(roleId, new UpdateRoleRequest("STUDENT", "Sinh viên", "FACULTY"), Guid.NewGuid()));
    }

    [Fact]
    public async Task UpdateRolePermissionsAsync_RemovingRolesManageFromAdmin_ThrowsConflict()
    {
        var adminRoleId = Guid.NewGuid();
        var otherPermId = Guid.NewGuid();
        _roleRepo.Setup(x => x.GetRoleByIdAsync(adminRoleId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Role { Id = adminRoleId, Code = "ADMIN", Name = "Quản trị viên", ScopeType = "SCHOOL", IsSystem = true });
        _roleRepo.Setup(x => x.GetPermissionsByIdsAsync(It.IsAny<IEnumerable<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([new Permission { Id = otherPermId, Code = "users.manage", Module = "Users" }]);

        await Assert.ThrowsAsync<ConflictException>(() =>
            _sut.UpdateRolePermissionsAsync(adminRoleId, new UpdateRolePermissionsRequest([otherPermId]), Guid.NewGuid()));

        _cacheInvalidator.Verify(x => x.InvalidateAll(), Times.Never);
    }

    [Fact]
    public async Task UpdateRolePermissionsAsync_ValidStaffPermissions_InvalidatesCacheImmediately()
    {
        var staffRoleId = Guid.NewGuid();
        var permId = Guid.NewGuid();
        _roleRepo.Setup(x => x.GetRoleByIdAsync(staffRoleId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Role { Id = staffRoleId, Code = "STAFF", Name = "Cán bộ Khoa", ScopeType = "FACULTY", IsSystem = true });
        _roleRepo.Setup(x => x.GetPermissionsByIdsAsync(It.IsAny<IEnumerable<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([new Permission { Id = permId, Code = "activities.manage", Module = "Activities" }]);
        _roleRepo.Setup(x => x.GetRoleDetailAsync(staffRoleId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new RoleDetailDto(staffRoleId, "STAFF", "Cán bộ Khoa", "FACULTY", true, [permId]));

        var result = await _sut.UpdateRolePermissionsAsync(staffRoleId, new UpdateRolePermissionsRequest([permId]), Guid.NewGuid());

        Assert.Single(result.PermissionIds);
        _roleRepo.Verify(x => x.ReplaceRolePermissionsAsync(staffRoleId, It.IsAny<IEnumerable<Guid>>(), It.IsAny<CancellationToken>()), Times.Once);
        _cacheInvalidator.Verify(x => x.InvalidateAll(), Times.Once);
    }

    [Fact]
    public async Task UpdateUserRolesAsync_MultipleRolesWithFacultyScope_ReplacesAndInvalidatesUserCache()
    {
        var userId = Guid.NewGuid();
        var staffRoleId = Guid.NewGuid();
        var orgRoleId = Guid.NewGuid();
        var facultyCntt = Guid.NewGuid();
        var facultyKt = Guid.NewGuid();

        _roleRepo.Setup(x => x.GetActiveUserByIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = userId, Email = "cb@dthu.edu.vn", FullName = "Cán bộ X" });
        _roleRepo.Setup(x => x.GetRolesByIdsAsync(It.IsAny<IEnumerable<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([
                new Role { Id = staffRoleId, Code = "STAFF", Name = "Cán bộ Khoa", ScopeType = "FACULTY", IsSystem = true },
                new Role { Id = orgRoleId, Code = "ORGANIZER", Name = "Ban tổ chức", ScopeType = "FACULTY", IsSystem = true }
            ]);
        _roleRepo.Setup(x => x.GetExistingFacultyIdsAsync(It.IsAny<IEnumerable<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new HashSet<Guid> { facultyCntt, facultyKt });
        _roleRepo.Setup(x => x.UserHasRoleCodeAsync(userId, "ADMIN", It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);

        IReadOnlyList<UserRole>? saved = null;
        _roleRepo.Setup(x => x.ReplaceUserRolesAsync(userId, It.IsAny<IEnumerable<UserRole>>(), It.IsAny<CancellationToken>()))
            .Callback<Guid, IEnumerable<UserRole>, CancellationToken>((_, roles, _) => saved = roles.ToList())
            .Returns(Task.CompletedTask);
        _roleRepo.Setup(x => x.GetUserRoleAssignmentsAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([
                new UserRoleAssignmentDto(staffRoleId, "STAFF", "Cán bộ Khoa", "FACULTY", facultyCntt, "CNTT", "CNTT"),
                new UserRoleAssignmentDto(orgRoleId, "ORGANIZER", "Ban tổ chức", "FACULTY", facultyKt, "KT", "Kinh tế")
            ]);

        var result = await _sut.UpdateUserRolesAsync(
            userId,
            new UpdateUserRolesRequest([
                new UserRoleAssignmentItem(staffRoleId, facultyCntt),
                new UserRoleAssignmentItem(orgRoleId, facultyKt)
            ]),
            Guid.NewGuid());

        Assert.NotNull(saved);
        Assert.Equal(2, saved!.Count);
        Assert.Equal(2, result.Count);
        _cacheInvalidator.Verify(x => x.InvalidateUser(userId), Times.Once);
    }

    [Fact]
    public async Task UpdateUserRolesAsync_FacultyRoleMissingFacultyId_ThrowsBadRequest()
    {
        var userId = Guid.NewGuid();
        var staffRoleId = Guid.NewGuid();

        _roleRepo.Setup(x => x.GetActiveUserByIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = userId, Email = "cb@dthu.edu.vn", FullName = "Cán bộ X" });
        _roleRepo.Setup(x => x.GetRolesByIdsAsync(It.IsAny<IEnumerable<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([
                new Role { Id = staffRoleId, Code = "STAFF", Name = "Cán bộ Khoa", ScopeType = "FACULTY", IsSystem = true }
            ]);

        await Assert.ThrowsAsync<BadRequestException>(() =>
            _sut.UpdateUserRolesAsync(
                userId,
                new UpdateUserRolesRequest([new UserRoleAssignmentItem(staffRoleId, null)]),
                Guid.NewGuid()));
    }

    [Fact]
    public async Task UpdateUserRolesAsync_RemovingAdminFromLastActiveAdmin_ThrowsConflict()
    {
        var adminUserId = Guid.NewGuid();
        var studentRoleId = Guid.NewGuid();

        _roleRepo.Setup(x => x.GetActiveUserByIdAsync(adminUserId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = adminUserId, Email = "admin@dthu.edu.vn", FullName = "Admin" });
        _roleRepo.Setup(x => x.GetRolesByIdsAsync(It.IsAny<IEnumerable<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([
                new Role { Id = studentRoleId, Code = "STUDENT", Name = "Sinh viên", ScopeType = "SELF", IsSystem = true }
            ]);
        _roleRepo.Setup(x => x.UserHasRoleCodeAsync(adminUserId, "ADMIN", It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        _roleRepo.Setup(x => x.CountActiveAdminUsersExcludingAsync(adminUserId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);

        await Assert.ThrowsAsync<ConflictException>(() =>
            _sut.UpdateUserRolesAsync(
                adminUserId,
                new UpdateUserRolesRequest([new UserRoleAssignmentItem(studentRoleId, null)]),
                Guid.NewGuid()));

        _cacheInvalidator.Verify(x => x.InvalidateUser(It.IsAny<Guid>()), Times.Never);
    }
}
