using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Activities.DTOs;
using CongNgheWeb.Application.Features.Registrations.DTOs;
using CongNgheWeb.Application.Features.Registrations.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/activities/{activityId:guid}")]
[Authorize]
public sealed class RegistrationsController : ControllerBase
{
    private const string ExcelContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private readonly IRegistrationService _registrationService;

    public RegistrationsController(IRegistrationService registrationService)
    {
        _registrationService = registrationService;
    }

    [HttpPost("registrations")]
    [HasPermission("registrations.create")]
    [ProducesResponseType(typeof(RegistrationResultDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<RegistrationResultDto>> Register(
        Guid activityId,
        CancellationToken cancellationToken)
    {
        var result = await _registrationService.RegisterAsync(activityId, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, result);
    }

    [HttpGet("registrations/me")]
    [ProducesResponseType(typeof(MyRegistrationStatusDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<MyRegistrationStatusDto>> GetMine(
        Guid activityId,
        CancellationToken cancellationToken)
        => Ok(await _registrationService.GetMyRegistrationAsync(activityId, cancellationToken));

    [HttpDelete("registrations/me")]
    [HasPermission("registrations.create")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> CancelOwn(Guid activityId, CancellationToken cancellationToken)
    {
        await _registrationService.CancelOwnAsync(activityId, cancellationToken);
        return NoContent();
    }

    [HttpPost("registrations/me/cancel-request")]
    [HasPermission("registrations.create")]
    [ProducesResponseType(typeof(RegistrationResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RegistrationResultDto>> SubmitCancelRequest(
        Guid activityId,
        [FromBody] CancelRequestDto request,
        CancellationToken cancellationToken)
        => Ok(await _registrationService.SubmitCancelRequestAsync(activityId, request, cancellationToken));

    [HttpPatch("registrations/{regId:guid}/cancel-review")]
    [HasPermission("registrations.manage")]
    [ProducesResponseType(typeof(RegistrationResultDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RegistrationResultDto>> ReviewCancelRequest(
        Guid activityId,
        Guid regId,
        [FromBody] CancelReviewRequest request,
        CancellationToken cancellationToken)
        => Ok(await _registrationService.ReviewCancelRequestAsync(activityId, regId, request, cancellationToken));

    [HttpDelete("registrations/{regId:guid}")]
    [HasPermission("registrations.manage")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> RemoveStudent(
        Guid activityId,
        Guid regId,
        [FromBody] RemoveRegistrationRequest request,
        CancellationToken cancellationToken)
    {
        await _registrationService.RemoveStudentAsync(activityId, regId, request, cancellationToken);
        return NoContent();
    }

    [HttpGet("registrations")]
    [HasPermission("registrations.manage")]
    [ProducesResponseType(typeof(PagedResult<RegistrationListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<RegistrationListItemDto>>> GetAll(
        Guid activityId,
        [FromQuery] string? status,
        [FromQuery] string? registrationType,
        [FromQuery] string? search,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _registrationService.GetRegistrationsAsync(
            activityId,
            new RegistrationQueryParams(status, registrationType, search, sortBy, sortOrder, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("registrations/export")]
    [HasPermission("registrations.manage")]
    public async Task<IActionResult> ExportExcel(Guid activityId, CancellationToken cancellationToken)
    {
        var (content, fileName) = await _registrationService.ExportRegistrationsExcelAsync(activityId, cancellationToken);
        return File(content, ExcelContentType, fileName);
    }

    [HttpGet("whitelists")]
    [ProducesResponseType(typeof(IReadOnlyList<ActivityWhitelistRuleDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ActivityWhitelistRuleDto>>> GetWhitelists(
        Guid activityId,
        CancellationToken cancellationToken)
        => Ok(await _registrationService.GetWhitelistsAsync(activityId, cancellationToken));

    [HttpPut("whitelists")]
    [HasPermission("registrations.manage")]
    [ProducesResponseType(typeof(IReadOnlyList<ActivityWhitelistRuleDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ActivityWhitelistRuleDto>>> UpdateWhitelists(
        Guid activityId,
        [FromBody] UpdateWhitelistsRequest request,
        CancellationToken cancellationToken)
        => Ok(await _registrationService.UpdateWhitelistsAsync(activityId, request, cancellationToken));
}
