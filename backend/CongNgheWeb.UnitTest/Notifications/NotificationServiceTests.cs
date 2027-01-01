using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Notifications.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Notifications;

public sealed class NotificationServiceTests
{
    private readonly Mock<INotificationRepository> _repoMock = new();
    private readonly Mock<IRealtimePublisher> _realtimeMock = new();
    private readonly Mock<IUnitOfWork> _uowMock = new();
    private readonly NotificationService _sut;

    public NotificationServiceTests()
    {
        _sut = new NotificationService(_repoMock.Object, _realtimeMock.Object, _uowMock.Object);
    }

    [Fact]
    public async Task CreateAndPushAsync_ValidNotification_PersistsAndPushesSignalREvent()
    {
        var userId = Guid.NewGuid();
        var refId = Guid.NewGuid();
        Notification? captured = null;

        _repoMock.Setup(r => r.AddAsync(It.IsAny<Notification>(), It.IsAny<CancellationToken>()))
            .Callback<Notification, CancellationToken>((n, _) => captured = n)
            .Returns(Task.CompletedTask);

        var dto = await _sut.CreateAndPushAsync(
            userId,
            "ATTENDANCE_SESSION_OPENED",
            "Phiên điểm danh đã mở",
            "Vui lòng bấm điểm danh trong 20 phút.",
            refId);

        Assert.NotNull(captured);
        Assert.Equal(userId, captured!.UserId);
        Assert.Equal("ATTENDANCE_SESSION_OPENED", captured.Type);
        Assert.False(captured.IsRead);
        Assert.Equal(dto.Id, captured.Id);

        _uowMock.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
        _realtimeMock.Verify(
            p => p.PublishToUserAsync(
                userId,
                "NotificationReceived",
                It.IsAny<object>(),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task GetMyNotificationsAsync_ReturnsPagedItemsAndUnreadCount()
    {
        var userId = Guid.NewGuid();
        var items = new List<Notification>
        {
            new() { Id = Guid.NewGuid(), UserId = userId, Type = "SYSTEM", Title = "T1", Content = "C1", IsRead = false },
            new() { Id = Guid.NewGuid(), UserId = userId, Type = "SYSTEM", Title = "T2", Content = "C2", IsRead = true }
        };

        _repoMock.Setup(r => r.GetPagedByUserAsync(userId, null, 1, 20, It.IsAny<CancellationToken>()))
            .ReturnsAsync((items, 2, 1));

        var result = await _sut.GetMyNotificationsAsync(userId, null, 1, 20);

        Assert.Equal(2, result.TotalCount);
        Assert.Equal(1, result.UnreadCount);
        Assert.Equal(2, result.Items.Count);
    }

    [Fact]
    public async Task MarkAsReadAsync_BelongsToCurrentUser_MarksReadAndSaves()
    {
        var userId = Guid.NewGuid();
        var notification = new Notification
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Type = "SYSTEM",
            Title = "Title",
            Content = "Body",
            IsRead = false
        };

        _repoMock.Setup(r => r.GetByIdAsync(notification.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(notification);

        await _sut.MarkAsReadAsync(userId, notification.Id);

        Assert.True(notification.IsRead);
        _uowMock.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task MarkAsReadAsync_BelongsToAnotherUser_ThrowsForbiddenException()
    {
        var ownerId = Guid.NewGuid();
        var otherUserId = Guid.NewGuid();
        var notification = new Notification
        {
            Id = Guid.NewGuid(),
            UserId = ownerId,
            Type = "SYSTEM",
            Title = "Title",
            Content = "Body",
            IsRead = false
        };

        _repoMock.Setup(r => r.GetByIdAsync(notification.Id, It.IsAny<CancellationToken>()))
            .ReturnsAsync(notification);

        await Assert.ThrowsAsync<ForbiddenException>(() => _sut.MarkAsReadAsync(otherUserId, notification.Id));
    }

    [Fact]
    public async Task MarkAllAsReadAsync_DelegatesToRepositoryAndSaves()
    {
        var userId = Guid.NewGuid();

        await _sut.MarkAllAsReadAsync(userId);

        _repoMock.Verify(r => r.MarkAllAsReadAsync(userId, It.IsAny<CancellationToken>()), Times.Once);
        _uowMock.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }
}
