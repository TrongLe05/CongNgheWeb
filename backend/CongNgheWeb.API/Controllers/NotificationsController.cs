using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Notifications.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/notifications")]
[Authorize]
public sealed class NotificationsController : ControllerBase
{
    private readonly INotificationService _notificationService;
    private readonly ICurrentUserService _currentUser;

    public NotificationsController(
        INotificationService notificationService,
        ICurrentUserService currentUser)
    {
        _notificationService = notificationService;
        _currentUser = currentUser;
    }

    [HttpGet]
    [ProducesResponseType(typeof(NotificationPagedResult), StatusCodes.Status200OK)]
    public async Task<ActionResult<NotificationPagedResult>> GetMyNotifications(
        [FromQuery] bool? isRead,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId
            ?? throw new UnauthorizedException("Token xác thực không hợp lệ.");

        var result = await _notificationService.GetMyNotificationsAsync(userId, isRead, page, pageSize, cancellationToken);
        return Ok(result);
    }

    [HttpPatch("{id:guid}/read")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> MarkAsRead(Guid id, CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId
            ?? throw new UnauthorizedException("Token xác thực không hợp lệ.");

        await _notificationService.MarkAsReadAsync(userId, id, cancellationToken);
        return NoContent();
    }

    [HttpPatch("read-all")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> MarkAllAsRead(CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId
            ?? throw new UnauthorizedException("Token xác thực không hợp lệ.");

        await _notificationService.MarkAllAsReadAsync(userId, cancellationToken);
        return NoContent();
    }
}
