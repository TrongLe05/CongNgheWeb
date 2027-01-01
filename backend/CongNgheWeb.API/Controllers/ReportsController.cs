using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Reports.DTOs;
using CongNgheWeb.Application.Features.Reports.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/reports")]
[Authorize]
public sealed class ReportsController : ControllerBase
{
    private readonly IReportService _reportService;

    public ReportsController(IReportService reportService)
    {
        _reportService = reportService;
    }

    [HttpGet("dashboard")]
    [HasPermission("reports.view")]
    [ProducesResponseType(typeof(DashboardReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DashboardReportDto>> GetDashboard(
        [FromQuery] Guid? semesterId,
        [FromQuery] Guid? facultyId,
        CancellationToken cancellationToken = default)
    {
        var result = await _reportService.GetDashboardAsync(semesterId, facultyId, cancellationToken);
        return Ok(result);
    }

    [HttpGet("social-work")]
    [HasPermission("reports.view")]
    [ProducesResponseType(typeof(PagedResult<SocialWorkStudentRowDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<SocialWorkStudentRowDto>>> GetSocialWorkReport(
        [FromQuery] Guid? facultyId,
        [FromQuery] Guid? classId,
        [FromQuery] Guid? semesterId,
        [FromQuery] string? completionStatus = "ALL",
        [FromQuery] string? search = null,
        [FromQuery] string? sortBy = "studentCode",
        [FromQuery] string? sortOrder = "asc",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _reportService.GetSocialWorkReportAsync(
            new SocialWorkReportQuery(facultyId, classId, semesterId, completionStatus, search, sortBy, sortOrder, page, pageSize),
            cancellationToken);

        return Ok(result);
    }

    [HttpGet("social-work/export")]
    [HasPermission("reports.export")]
    public async Task<IActionResult> ExportSocialWorkReport(
        [FromQuery] string format = "xlsx",
        [FromQuery] Guid? facultyId = null,
        [FromQuery] Guid? classId = null,
        [FromQuery] Guid? semesterId = null,
        [FromQuery] string? completionStatus = "ALL",
        CancellationToken cancellationToken = default)
    {
        var file = await _reportService.ExportSocialWorkReportAsync(
            new SocialWorkExportQuery(format, facultyId, classId, semesterId, completionStatus),
            cancellationToken);

        return File(file.Content, file.ContentType, file.FileName);
    }
}
