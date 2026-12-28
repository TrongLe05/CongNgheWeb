using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Users.DTOs;
using CongNgheWeb.Application.Features.Users.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Users;

public sealed class ProfileServiceTests
{
    private readonly Mock<IUserManagementRepository> _userRepo = new();
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IRepository<User>> _userGenericRepo = new();
    private readonly ProfileService _sut;

    public ProfileServiceTests()
    {
        _uow.Setup(x => x.Repository<User>()).Returns(_userGenericRepo.Object);
        _uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);
        _sut = new ProfileService(_userRepo.Object, _uow.Object);
    }

    [Fact]
    public async Task UpdateMyProfileAsync_ValidAvatarPrefixPhoneAddress_UpdatesOnlyAllowedFields()
    {
        var userId = Guid.NewGuid();
        var user = new User
        {
            Id = userId,
            StudentCode = "0023412345",
            Email = "sv@dthu.edu.vn",
            FullName = "Nguyễn Văn A"
        };
        var validAvatar = $"avatars/{userId:D}/avt.png";

        _userRepo.Setup(x => x.GetActiveUserByIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _userRepo.Setup(x => x.GetUserDetailAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserDetailDto(
                userId, "0023412345", "sv@dthu.edu.vn", "Nguyễn Văn A", validAvatar, "0912345678", "Cao Lãnh, Đồng Tháp",
                null, null, null, null, null, null, null, null, null, false, false, DateTimeOffset.UtcNow, [], []));

        var result = await _sut.UpdateMyProfileAsync(
            userId,
            new UpdateMyProfileRequest(validAvatar, "0912345678", "Cao Lãnh, Đồng Tháp"));

        Assert.Equal(validAvatar, user.AvatarUrl);
        Assert.Equal("0912345678", user.Phone);
        Assert.Equal("Cao Lãnh, Đồng Tháp", user.Address);
        Assert.Equal("0023412345", user.StudentCode);
        Assert.Equal(validAvatar, result.AvatarUrl);
    }

    [Theory]
    [InlineData("evidences/other-user/a.jpg")]
    [InlineData("avatars/00000000-0000-0000-0000-000000000000/a.png")]
    [InlineData("avatars/../secret.png")]
    [InlineData("https://evil.example.com/a.png")]
    public async Task UpdateMyProfileAsync_InvalidAvatarUrl_ThrowsBadRequest(string maliciousAvatar)
    {
        var userId = Guid.NewGuid();
        _userRepo.Setup(x => x.GetActiveUserByIdAsync(userId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { Id = userId, Email = "sv@dthu.edu.vn", FullName = "SV" });

        await Assert.ThrowsAsync<BadRequestException>(() =>
            _sut.UpdateMyProfileAsync(userId, new UpdateMyProfileRequest(maliciousAvatar, "0912345678", "Đồng Tháp")));
    }

    [Fact]
    public async Task GetMySocialWorkSummaryAsync_MapsCompletedGreenAbsentRedAndExcusedNeutralWithDecimalTotal()
    {
        var userId = Guid.NewGuid();
        var act1 = Guid.NewGuid();
        var act2 = Guid.NewGuid();
        var act3 = Guid.NewGuid();

        _userRepo.Setup(x => x.GetSocialWorkSummaryDataAsync(userId, 1, 20, It.IsAny<CancellationToken>()))
            .ReturnsAsync((
                1.5m,
                3,
                new List<SocialWorkHistoryRawRow>
                {
                    new(act1, "Hiến máu nhân đạo", DateTimeOffset.UtcNow.AddDays(-5), "COMPLETED", 0.5m),
                    new(act2, "Sinh hoạt công dân", DateTimeOffset.UtcNow.AddDays(-10), "ABSENT", 0.0m),
                    new(act3, "Mùa hè xanh", DateTimeOffset.UtcNow.AddDays(-15), "EXCUSED", 0.0m)
                }));

        var summary = await _sut.GetMySocialWorkSummaryAsync(userId, 1, 20);

        Assert.Equal(1.5m, summary.TotalDays);
        Assert.Equal(8.0m, summary.TargetDays);
        Assert.False(summary.IsCompleted);
        Assert.Equal(3, summary.History.Items.Count);

        Assert.Equal("WIN_GREEN", summary.History.Items[0].VisualState);
        Assert.False(summary.History.Items[0].HasDisciplineWarning);

        Assert.Equal("LOSS_RED", summary.History.Items[1].VisualState);
        Assert.True(summary.History.Items[1].HasDisciplineWarning);

        Assert.Equal("NEUTRAL", summary.History.Items[2].VisualState);
        Assert.False(summary.History.Items[2].HasDisciplineWarning);
    }

    [Fact]
    public async Task GetMySocialWorkSummaryAsync_WhenTotalDaysReachesEight_IsCompletedTrue()
    {
        var userId = Guid.NewGuid();
        _userRepo.Setup(x => x.GetSocialWorkSummaryDataAsync(userId, 1, 20, It.IsAny<CancellationToken>()))
            .ReturnsAsync((8.0m, 0, new List<SocialWorkHistoryRawRow>()));

        var summary = await _sut.GetMySocialWorkSummaryAsync(userId, 1, 20);

        Assert.Equal(8.0m, summary.TotalDays);
        Assert.True(summary.IsCompleted);
    }
}
