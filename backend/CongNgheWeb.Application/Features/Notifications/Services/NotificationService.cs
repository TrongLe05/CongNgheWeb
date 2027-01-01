using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Features.Notifications.Services;

public sealed class NotificationService : INotificationService
{
    private readonly INotificationRepository _notificationRepository;
    private readonly IRealtimePublisher _realtimePublisher;
    private readonly IUnitOfWork _unitOfWork;

    public NotificationService(
        INotificationRepository notificationRepository,
        IRealtimePublisher realtimePublisher,
        IUnitOfWork unitOfWork)
    {
        _notificationRepository = notificationRepository;
        _realtimePublisher = realtimePublisher;
        _unitOfWork = unitOfWork;
    }

    public async Task<NotificationDto> CreateAndPushAsync(
        Guid userId,
        string type,
        string title,
        string content,
        Guid? referenceId = null,
        CancellationToken cancellationToken = default)
    {
        var notification = new Notification
        {
            UserId = userId,
            Type = type.Trim(),
            Title = title.Trim(),
            Content = content.Trim(),
            ReferenceId = referenceId,
            IsRead = false,
            CreatedAt = DateTimeOffset.UtcNow
        };

        await _notificationRepository.AddAsync(notification, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var dto = MapToDto(notification);
        await _realtimePublisher.PublishToUserAsync(userId, "NotificationReceived", dto, cancellationToken);
        return dto;
    }

    public async Task<NotificationPagedResult> GetMyNotificationsAsync(
        Guid userId,
        bool? isRead,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var normalizedPage = page < 1 ? 1 : page;
        var normalizedPageSize = pageSize is < 1 or > 100 ? 20 : pageSize;

        var (items, totalCount, unreadCount) = await _notificationRepository.GetPagedByUserAsync(
            userId,
            isRead,
            normalizedPage,
            normalizedPageSize,
            cancellationToken);

        return new NotificationPagedResult(
            items.Select(MapToDto).ToList(),
            normalizedPage,
            normalizedPageSize,
            totalCount,
            unreadCount);
    }

    public async Task MarkAsReadAsync(Guid userId, Guid notificationId, CancellationToken cancellationToken = default)
    {
        var notification = await _notificationRepository.GetByIdAsync(notificationId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy thông báo.");

        if (notification.UserId != userId)
        {
            throw new ForbiddenException("Bạn không có quyền thao tác trên thông báo của người khác.");
        }

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task MarkAllAsReadAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        await _notificationRepository.MarkAllAsReadAsync(userId, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private static NotificationDto MapToDto(Notification n) => new(
        n.Id,
        n.Type,
        n.Title,
        n.Content,
        n.ReferenceId,
        n.IsRead,
        n.CreatedAt);
}
