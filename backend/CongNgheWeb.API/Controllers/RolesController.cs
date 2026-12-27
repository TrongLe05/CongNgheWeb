using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Roles.DTOs;
using CongNgheWeb.Application.Features.Roles.Services;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/roles")]
[HasPermission("roles.manage")]
public sealed class RolesController : ControllerBase
{
    private readonly IRoleService _roleService;
    private readonly ICurrentUserService _currentUser;

    public RolesController(IRoleService roleService, ICurrentUserService currentUser)
    {
        _roleService = roleService;
        _currentUser = currentUser;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<RoleListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<RoleListItemDto>>> GetRoles(
        [FromQuery] string? search,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _roleService.GetRolesAsync(
            new RoleQueryParams(search, sortBy, sortOrder, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(RoleDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RoleDetailDto>> GetRoleById(Guid id, CancellationToken cancellationToken)
    {
        var result = await _roleService.GetRoleByIdAsync(id, cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    [ProducesResponseType(typeof(RoleDetailDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<RoleDetailDto>> CreateRole(
        [FromBody] CreateRoleRequest request,
        CancellationToken cancellationToken)
    {
        var created = await _roleService.CreateRoleAsync(request, _currentUser.UserId, cancellationToken);
        return CreatedAtAction(nameof(GetRoleById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(RoleDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RoleDetailDto>> UpdateRole(
        Guid id,
        [FromBody] UpdateRoleRequest request,
        CancellationToken cancellationToken)
    {
        var updated = await _roleService.UpdateRoleAsync(id, request, _currentUser.UserId, cancellationToken);
        return Ok(updated);
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteRole(Guid id, CancellationToken cancellationToken)
    {
        await _roleService.DeleteRoleAsync(id, _currentUser.UserId, cancellationToken);
        return NoContent();
    }

    [HttpPut("{id:guid}/permissions")]
    [ProducesResponseType(typeof(RoleDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RoleDetailDto>> UpdateRolePermissions(
        Guid id,
        [FromBody] UpdateRolePermissionsRequest request,
        CancellationToken cancellationToken)
    {
        var updated = await _roleService.UpdateRolePermissionsAsync(id, request, _currentUser.UserId, cancellationToken);
        return Ok(updated);
    }

    // Placed in RolesController per Plan 2 architecture to avoid file conflict with Plan 3 UsersController
    [HttpPut("/api/v1/users/{userId:guid}/roles")]
    [ProducesResponseType(typeof(IReadOnlyList<UserRoleAssignmentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UserRoleAssignmentDto>>> UpdateUserRoles(
        Guid userId,
        [FromBody] UpdateUserRolesRequest request,
        CancellationToken cancellationToken)
    {
        var updated = await _roleService.UpdateUserRolesAsync(userId, request, _currentUser.UserId, cancellationToken);
        return Ok(updated);
    }
}
