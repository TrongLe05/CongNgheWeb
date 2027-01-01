using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Catalogs.DTOs;
using CongNgheWeb.Application.Features.Catalogs.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/activity-categories")]
[Authorize]
public sealed class ActivityCategoriesController : ControllerBase
{
    private readonly ICatalogService _catalogService;

    public ActivityCategoriesController(ICatalogService catalogService)
    {
        _catalogService = catalogService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ActivityCategoryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ActivityCategoryDto>>> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _catalogService.GetActivityCategoriesAsync(
            new CatalogQueryParams(search, sortBy, sortOrder, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ActivityCategoryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ActivityCategoryDto>> GetById(Guid id, CancellationToken cancellationToken)
        => Ok(await _catalogService.GetActivityCategoryByIdAsync(id, cancellationToken));

    [HttpPost]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(typeof(ActivityCategoryDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<ActivityCategoryDto>> Create(
        [FromBody] CreateActivityCategoryRequest request,
        CancellationToken cancellationToken)
    {
        var created = await _catalogService.CreateActivityCategoryAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(typeof(ActivityCategoryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ActivityCategoryDto>> Update(
        Guid id,
        [FromBody] UpdateActivityCategoryRequest request,
        CancellationToken cancellationToken)
        => Ok(await _catalogService.UpdateActivityCategoryAsync(id, request, cancellationToken));

    [HttpDelete("{id:guid}")]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _catalogService.DeleteActivityCategoryAsync(id, cancellationToken);
        return NoContent();
    }
}
