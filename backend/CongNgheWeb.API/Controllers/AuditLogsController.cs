using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Audit.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/audit-logs")]
[Authorize]
[HasPermission("audit.view")]
public sealed class AuditLogsController : ControllerBase
{
    private readonly IAuditQueryService _auditQueryService;

    public AuditLogsController(IAuditQueryService auditQueryService)
    {
        _auditQueryService = auditQueryService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<AuditLogDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<AuditLogDto>>> GetAuditLogs(
        [FromQuery] Guid? actorId,
        [FromQuery] string? entityName,
        [FromQuery] string? action,
        [FromQuery] DateTimeOffset? fromUtc,
        [FromQuery] DateTimeOffset? toUtc,
        [FromQuery] string? sortBy = "createdAt",
        [FromQuery] string? sortOrder = "desc",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _auditQueryService.GetAuditLogsAsync(
            new AuditLogQueryFilter(actorId, entityName, action, fromUtc, toUtc, sortBy, sortOrder, page, pageSize),
            cancellationToken);

        return Ok(result);
    }
}
