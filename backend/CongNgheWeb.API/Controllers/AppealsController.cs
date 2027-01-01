using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Attendance.DTOs;
using CongNgheWeb.Application.Features.Attendance.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1")]
[Authorize]
public sealed class AppealsController : ControllerBase
{
    private readonly IAttendanceService _attendanceService;

    public AppealsController(IAttendanceService attendanceService)
    {
        _attendanceService = attendanceService;
    }

    [HttpGet("activities/{activityId:guid}/appeals")]
    [HasPermission("attendance.manage")]
    [ProducesResponseType(typeof(PagedResult<AttendanceAppealDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<AttendanceAppealDto>>> GetAppeals(
        Guid activityId,
        [FromQuery] string? status,
        [FromQuery] string? search,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _attendanceService.GetAppealsAsync(
            activityId, status, search, sortBy, sortOrder, page, pageSize, cancellationToken);
        return Ok(result);
    }

    [HttpPost("activities/{activityId:guid}/appeals")]
    [HasPermission("attendance.checkin")]
    [ProducesResponseType(typeof(AttendanceAppealDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<AttendanceAppealDto>> CreateAppeal(
        Guid activityId,
        [FromBody] CreateAppealRequest request,
        CancellationToken cancellationToken = default)
    {
        var created = await _attendanceService.CreateAppealAsync(activityId, request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPatch("appeals/{appealId:guid}/review")]
    [HasPermission("attendance.manage")]
    [ProducesResponseType(typeof(AttendanceAppealDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AttendanceAppealDto>> ReviewAppeal(
        Guid appealId,
        [FromBody] ReviewAppealRequest request,
        CancellationToken cancellationToken = default)
    {
        var updated = await _attendanceService.ReviewAppealAsync(appealId, request, cancellationToken);
        return Ok(updated);
    }
}
