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
public sealed class AttendanceController : ControllerBase
{
    private readonly IAttendanceService _attendanceService;

    public AttendanceController(IAttendanceService attendanceService)
    {
        _attendanceService = attendanceService;
    }

    [HttpGet("activities/{activityId:guid}/attendance-sessions")]
    [ProducesResponseType(typeof(IReadOnlyList<AttendanceSessionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AttendanceSessionDto>>> GetSessions(
        Guid activityId,
        CancellationToken cancellationToken = default)
    {
        var sessions = await _attendanceService.GetSessionsAsync(activityId, cancellationToken);
        return Ok(sessions);
    }

    [HttpPost("activities/{activityId:guid}/attendance-sessions")]
    [HasPermission("attendance.manage")]
    [ProducesResponseType(typeof(AttendanceSessionDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<AttendanceSessionDto>> OpenSession(
        Guid activityId,
        [FromBody] OpenAttendanceSessionRequest request,
        CancellationToken cancellationToken = default)
    {
        var created = await _attendanceService.OpenSessionAsync(activityId, request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPost("attendance-sessions/{sessionId:guid}/close")]
    [HasPermission("attendance.manage")]
    [ProducesResponseType(typeof(CloseAttendanceSessionResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<CloseAttendanceSessionResponse>> CloseSession(
        Guid sessionId,
        CancellationToken cancellationToken = default)
    {
        var result = await _attendanceService.CloseSessionAsync(sessionId, cancellationToken);
        return Ok(result);
    }

    [HttpPost("attendance-sessions/{sessionId:guid}/check-in")]
    [HasPermission("attendance.checkin")]
    [ProducesResponseType(typeof(CheckInResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<CheckInResponse>> CheckIn(
        Guid sessionId,
        [FromBody] CheckInRequest request,
        CancellationToken cancellationToken = default)
    {
        var result = await _attendanceService.CheckInAsync(sessionId, request, cancellationToken);
        return Ok(result);
    }

    [HttpPost("activities/{activityId:guid}/attendance-records/manual")]
    [HasPermission("attendance.manage")]
    [ProducesResponseType(typeof(ManualAttendanceResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ManualAttendanceResponse>> RecordManual(
        Guid activityId,
        [FromBody] ManualAttendanceRequest request,
        CancellationToken cancellationToken = default)
    {
        var result = await _attendanceService.RecordManualAttendanceAsync(activityId, request, cancellationToken);
        return Ok(result);
    }

    [HttpPost("attendance-sessions/{sessionId:guid}/approve-auto")]
    [HasPermission("attendance.manage")]
    [ProducesResponseType(typeof(ApproveAutoFallbackResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ApproveAutoFallbackResponse>> ApproveAutoFallback(
        Guid sessionId,
        [FromBody] ApproveAutoFallbackRequest request,
        CancellationToken cancellationToken = default)
    {
        var result = await _attendanceService.ApproveAutoFallbackAsync(sessionId, request, cancellationToken);
        return Ok(result);
    }

    [HttpGet("activities/{activityId:guid}/attendance-records")]
    [HasPermission("attendance.manage")]
    [ProducesResponseType(typeof(PagedResult<AttendanceRecordDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<AttendanceRecordDto>>> GetRecords(
        Guid activityId,
        [FromQuery] string? status,
        [FromQuery] string? search,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _attendanceService.GetRecordsAsync(
            activityId, status, search, sortBy, sortOrder, page, pageSize, cancellationToken);
        return Ok(result);
    }

    [HttpGet("activities/{activityId:guid}/attendance-records/anomalies")]
    [HasPermission("attendance.manage")]
    [ProducesResponseType(typeof(PagedResult<AttendanceRecordDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<AttendanceRecordDto>>> GetAnomalies(
        Guid activityId,
        [FromQuery] string? search,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _attendanceService.GetAnomaliesAsync(
            activityId, search, sortBy, sortOrder, page, pageSize, cancellationToken);
        return Ok(result);
    }

    [HttpPatch("attendance-records/{recordId:guid}/review")]
    [HasPermission("attendance.manage")]
    [ProducesResponseType(typeof(AttendanceRecordDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AttendanceRecordDto>> ReviewRecord(
        Guid recordId,
        [FromBody] ReviewAttendanceRecordRequest request,
        CancellationToken cancellationToken = default)
    {
        var result = await _attendanceService.ReviewRecordAsync(recordId, request, cancellationToken);
        return Ok(result);
    }
}
