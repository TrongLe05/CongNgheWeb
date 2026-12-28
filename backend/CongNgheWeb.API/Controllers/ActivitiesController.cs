using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Activities.DTOs;
using CongNgheWeb.Application.Features.Activities.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/activities")]
[Authorize]
public sealed class ActivitiesController : ControllerBase
{
    private readonly IActivityService _activityService;

    public ActivitiesController(IActivityService activityService)
    {
        _activityService = activityService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ActivitySummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ActivitySummaryDto>>> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] Guid? facultyId,
        [FromQuery] Guid? semesterId,
        [FromQuery] bool? isMandatory,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        CancellationToken cancellationToken = default)
    {
        var result = await _activityService.GetActivitiesAsync(
            new ActivityQueryParams(search, status, facultyId, semesterId, isMandatory, sortBy, sortOrder, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("archived")]
    [ProducesResponseType(typeof(PagedResult<ActivitySummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ActivitySummaryDto>>> GetArchived(
        [FromQuery] string? search,
        [FromQuery] Guid? facultyId,
        [FromQuery] Guid? semesterId,
        [FromQuery] bool? isMandatory,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        CancellationToken cancellationToken = default)
    {
        var result = await _activityService.GetArchivedActivitiesAsync(
            new ActivityQueryParams(search, null, facultyId, semesterId, isMandatory, sortBy, sortOrder, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ActivityDetailDto>> GetById(Guid id, CancellationToken cancellationToken)
        => Ok(await _activityService.GetByIdAsync(id, cancellationToken));

    [HttpPost]
    [HasPermission("activities.create")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<ActivityDetailDto>> Create(
        [FromBody] CreateActivityRequest request,
        CancellationToken cancellationToken)
    {
        var created = await _activityService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [HasPermission("activities.manage")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ActivityDetailDto>> Update(
        Guid id,
        [FromBody] UpdateActivityRequest request,
        CancellationToken cancellationToken)
        => Ok(await _activityService.UpdateAsync(id, request, cancellationToken));

    [HttpDelete("{id:guid}")]
    [HasPermission("activities.manage")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _activityService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/submit")]
    [HasPermission("activities.create")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ActivityDetailDto>> Submit(Guid id, CancellationToken cancellationToken)
        => Ok(await _activityService.SubmitAsync(id, cancellationToken));

    [HttpPost("{id:guid}/approve")]
    [HasPermission("activities.approve")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ActivityDetailDto>> Approve(Guid id, CancellationToken cancellationToken)
        => Ok(await _activityService.ApproveAsync(id, cancellationToken));

    [HttpPost("{id:guid}/reject")]
    [HasPermission("activities.approve")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ActivityDetailDto>> Reject(
        Guid id,
        [FromBody] RejectActivityRequest request,
        CancellationToken cancellationToken)
        => Ok(await _activityService.RejectAsync(id, request, cancellationToken));

    [HttpPost("{id:guid}/cancel")]
    [HasPermission("activities.manage")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ActivityDetailDto>> Cancel(
        Guid id,
        [FromBody] CancelActivityRequest request,
        CancellationToken cancellationToken)
        => Ok(await _activityService.CancelAsync(id, request, cancellationToken));
}
