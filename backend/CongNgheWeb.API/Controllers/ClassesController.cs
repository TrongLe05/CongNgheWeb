using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Catalogs.DTOs;
using CongNgheWeb.Application.Features.Catalogs.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/classes")]
[Authorize]
public sealed class ClassesController : ControllerBase
{
    private readonly ICatalogService _catalogService;

    public ClassesController(ICatalogService catalogService)
    {
        _catalogService = catalogService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ClassRoomDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<ClassRoomDto>>> GetAll(
        [FromQuery] Guid? facultyId,
        [FromQuery] Guid? cohortId,
        [FromQuery] string? search,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _catalogService.GetClassesAsync(
            new ClassQueryParams(facultyId, cohortId, search, sortBy, sortOrder, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ClassRoomDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ClassRoomDto>> GetById(Guid id, CancellationToken cancellationToken)
        => Ok(await _catalogService.GetClassByIdAsync(id, cancellationToken));

    [HttpPost]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(typeof(ClassRoomDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<ClassRoomDto>> Create(
        [FromBody] CreateClassRoomRequest request,
        CancellationToken cancellationToken)
    {
        var created = await _catalogService.CreateClassAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(typeof(ClassRoomDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ClassRoomDto>> Update(
        Guid id,
        [FromBody] UpdateClassRoomRequest request,
        CancellationToken cancellationToken)
        => Ok(await _catalogService.UpdateClassAsync(id, request, cancellationToken));

    [HttpDelete("{id:guid}")]
    [HasPermission("catalogs.manage")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _catalogService.DeleteClassAsync(id, cancellationToken);
        return NoContent();
    }
}
