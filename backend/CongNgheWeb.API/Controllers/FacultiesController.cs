using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Catalogs.DTOs;
using CongNgheWeb.Application.Features.Catalogs.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/faculties")]
[Authorize]
public sealed class FacultiesController : ControllerBase
{
    private readonly ICatalogService _catalogService;

    public FacultiesController(ICatalogService catalogService)
    {
        _catalogService = catalogService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<FacultyDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<FacultyDto>>> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _catalogService.GetFacultiesAsync(
            new CatalogQueryParams(search, sortBy, sortOrder, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(FacultyDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<FacultyDto>> GetById(Guid id, CancellationToken cancellationToken)
        => Ok(await _catalogService.GetFacultyByIdAsync(id, cancellationToken));

    [HttpPost]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(typeof(FacultyDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<FacultyDto>> Create(
        [FromBody] CreateFacultyRequest request,
        CancellationToken cancellationToken)
    {
        var created = await _catalogService.CreateFacultyAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(typeof(FacultyDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<FacultyDto>> Update(
        Guid id,
        [FromBody] UpdateFacultyRequest request,
        CancellationToken cancellationToken)
        => Ok(await _catalogService.UpdateFacultyAsync(id, request, cancellationToken));

    [HttpDelete("{id:guid}")]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _catalogService.DeleteFacultyAsync(id, cancellationToken);
        return NoContent();
    }
}
