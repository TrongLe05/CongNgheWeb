using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Catalogs.DTOs;
using CongNgheWeb.Application.Features.Catalogs.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/cohorts")]
[Authorize]
public sealed class CohortsController : ControllerBase
{
    private readonly ICatalogService _catalogService;

    public CohortsController(ICatalogService catalogService)
    {
        _catalogService = catalogService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<CohortDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<CohortDto>>> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _catalogService.GetCohortsAsync(
            new CatalogQueryParams(search, sortBy, sortOrder, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(CohortDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CohortDto>> GetById(Guid id, CancellationToken cancellationToken)
        => Ok(await _catalogService.GetCohortByIdAsync(id, cancellationToken));

    [HttpPost]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(typeof(CohortDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<CohortDto>> Create(
        [FromBody] CreateCohortRequest request,
        CancellationToken cancellationToken)
    {
        var created = await _catalogService.CreateCohortAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(typeof(CohortDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CohortDto>> Update(
        Guid id,
        [FromBody] UpdateCohortRequest request,
        CancellationToken cancellationToken)
        => Ok(await _catalogService.UpdateCohortAsync(id, request, cancellationToken));

    [HttpDelete("{id:guid}")]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _catalogService.DeleteCohortAsync(id, cancellationToken);
        return NoContent();
    }
}
