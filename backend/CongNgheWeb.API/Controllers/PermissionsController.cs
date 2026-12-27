using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Features.Roles.DTOs;
using CongNgheWeb.Application.Features.Roles.Services;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/permissions")]
[HasPermission("roles.manage")]
public sealed class PermissionsController : ControllerBase
{
    private readonly IRoleService _roleService;

    public PermissionsController(IRoleService roleService)
    {
        _roleService = roleService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PermissionGroupDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PermissionGroupDto>>> GetPermissions(CancellationToken cancellationToken)
    {
        var result = await _roleService.GetPermissionsGroupedAsync(cancellationToken);
        return Ok(result);
    }
}
