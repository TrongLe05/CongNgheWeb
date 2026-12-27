using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Catalogs.DTOs;
using CongNgheWeb.Application.Features.Catalogs.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/semesters")]
[Authorize]
public sealed class SemestersController : ControllerBase
{
    private readonly ICatalogService _catalogService;

    public SemestersController(ICatalogService catalogService)
    {
        _catalogService = catalogService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<SemesterDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<SemesterDto>>> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _catalogService.GetSemestersAsync(
            new CatalogQueryParams(search, sortBy, sortOrder, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(SemesterDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SemesterDto>> GetById(Guid id, CancellationToken cancellationToken)
        => Ok(await _catalogService.GetSemesterByIdAsync(id, cancellationToken));

    [HttpPost]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(typeof(SemesterDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<SemesterDto>> Create(
        [FromBody] CreateSemesterRequest request,
        CancellationToken cancellationToken)
    {
        var created = await _catalogService.CreateSemesterAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(typeof(SemesterDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SemesterDto>> Update(
        Guid id,
        [FromBody] UpdateSemesterRequest request,
        CancellationToken cancellationToken)
        => Ok(await _catalogService.UpdateSemesterAsync(id, request, cancellationToken));

    [HttpDelete("{id:guid}")]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _catalogService.DeleteSemesterAsync(id, cancellationToken);
        return NoContent();
    }
}
