namespace CongNgheWeb.Application.Features.Notifications.Services;

public sealed record NotificationDto(
    Guid Id,
    string Type,
    string Title,
    string Content,
    Guid? ReferenceId,
    bool IsRead,
    DateTimeOffset CreatedAt);

public sealed record NotificationPagedResult(
    IReadOnlyList<NotificationDto> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int UnreadCount)
{
    public int TotalPages => PageSize <= 0 ? 0 : (int)Math.Ceiling(TotalCount / (double)PageSize);
}

public interface INotificationService
{
    Task<NotificationDto> CreateAndPushAsync(
        Guid userId,
        string type,
        string title,
        string content,
        Guid? referenceId = null,
        CancellationToken cancellationToken = default);

    Task<NotificationPagedResult> GetMyNotificationsAsync(
        Guid userId,
        bool? isRead,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task MarkAsReadAsync(Guid userId, Guid notificationId, CancellationToken cancellationToken = default);

    Task MarkAllAsReadAsync(Guid userId, CancellationToken cancellationToken = default);
}
