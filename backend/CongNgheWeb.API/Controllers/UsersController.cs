using CongNgheWeb.API.Authorization;
using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Users.DTOs;
using CongNgheWeb.Application.Features.Users.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

[ApiController]
[Route("api/v1/users")]
public sealed class UsersController : ControllerBase
{
    private readonly IUserManagementService _userManagementService;
    private readonly IProfileService _profileService;
    private readonly ICurrentUserService _currentUser;

    public UsersController(
        IUserManagementService userManagementService,
        IProfileService profileService,
        ICurrentUserService currentUser)
    {
        _userManagementService = userManagementService;
        _profileService = profileService;
        _currentUser = currentUser;
    }

    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType(typeof(UserDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<UserDetailDto>> GetMyProfile(CancellationToken cancellationToken)
        => Ok(await _profileService.GetMyProfileAsync(RequireCurrentUserId(), cancellationToken));

    [HttpPatch("me")]
    [Authorize]
    [ProducesResponseType(typeof(UserDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<UserDetailDto>> UpdateMyProfile(
        [FromBody] UpdateMyProfileRequest request,
        CancellationToken cancellationToken)
        => Ok(await _profileService.UpdateMyProfileAsync(RequireCurrentUserId(), request, cancellationToken));

    [HttpGet("me/social-work-summary")]
    [Authorize]
    [ProducesResponseType(typeof(SocialWorkSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SocialWorkSummaryDto>> GetMySocialWorkSummary(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
        => Ok(await _profileService.GetMySocialWorkSummaryAsync(RequireCurrentUserId(), page, pageSize, cancellationToken));

    [HttpGet]
    [HasPermission("users.manage")]
    [ProducesResponseType(typeof(PagedResult<UserListItemDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<UserListItemDto>>> GetUsers(
        [FromQuery] string? search,
        [FromQuery] Guid? facultyId,
        [FromQuery] Guid? classId,
        [FromQuery] Guid? roleId,
        [FromQuery] bool? isLocked,
        [FromQuery] string? sortBy,
        [FromQuery] string? sortOrder,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _userManagementService.GetUsersAsync(
            new UserQueryParams(search, facultyId, classId, roleId, isLocked, sortBy, sortOrder, page, pageSize),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    [HasPermission("users.manage")]
    [ProducesResponseType(typeof(UserDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<UserDetailDto>> GetUserById(Guid id, CancellationToken cancellationToken)
        => Ok(await _userManagementService.GetUserByIdAsync(id, cancellationToken));

    [HttpPost]
    [HasPermission("users.manage")]
    [ProducesResponseType(typeof(CreateUserResponse), StatusCodes.Status201Created)]
    public async Task<ActionResult<CreateUserResponse>> CreateUser(
        [FromBody] CreateUserRequest request,
        CancellationToken cancellationToken)
    {
        var created = await _userManagementService.CreateUserAsync(request, _currentUser.UserId, cancellationToken);
        return CreatedAtAction(nameof(GetUserById), new { id = created.User.Id }, created);
    }

    [HttpPut("{id:guid}")]
    [HasPermission("users.manage")]
    [ProducesResponseType(typeof(UserDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<UserDetailDto>> UpdateUser(
        Guid id,
        [FromBody] UpdateUserRequest request,
        CancellationToken cancellationToken)
        => Ok(await _userManagementService.UpdateUserAsync(id, request, _currentUser.UserId, cancellationToken));

    [HttpPatch("{id:guid}/lock")]
    [HasPermission("users.manage")]
    [ProducesResponseType(typeof(UserDetailDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<UserDetailDto>> SetLockStatus(
        Guid id,
        [FromBody] LockUserRequest request,
        CancellationToken cancellationToken)
    {
        var actorId = RequireCurrentUserId();
        return Ok(await _userManagementService.SetLockStatusAsync(id, request, actorId, cancellationToken));
    }

    [HttpPost("{id:guid}/reset-password")]
    [HasPermission("users.manage")]
    [ProducesResponseType(typeof(ResetPasswordAdminResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<ResetPasswordAdminResponse>> ResetPassword(
        Guid id,
        [FromBody] ResetPasswordAdminRequest request,
        CancellationToken cancellationToken)
        => Ok(await _userManagementService.ResetPasswordAsync(id, request, _currentUser.UserId, cancellationToken));

    [HttpDelete("{id:guid}")]
    [HasPermission("users.manage")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteUser(Guid id, CancellationToken cancellationToken)
    {
        var actorId = RequireCurrentUserId();
        await _userManagementService.DeleteUserAsync(id, actorId, cancellationToken);
        return NoContent();
    }

    [HttpGet("import-template")]
    [HasPermission("users.import")]
    public IActionResult DownloadImportTemplate()
    {
        var bytes = _userManagementService.GenerateImportTemplate();
        return File(
            bytes,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "students-import-template.xlsx");
    }

    [HttpPost("import")]
    [HasPermission("users.import")]
    [RequestSizeLimit(10_485_760)]
    [ProducesResponseType(typeof(ImportStudentsResult), StatusCodes.Status200OK)]
    public async Task<ActionResult<ImportStudentsResult>> ImportStudents(
        [FromForm] IFormFile? file,
        [FromForm] Guid classId,
        [FromForm] string passwordMode = "MSSV_AT_FACULTY",
        CancellationToken cancellationToken = default)
    {
        if (file is null || file.Length == 0)
        {
            throw new BadRequestException("Vui lòng chọn file Excel (.xlsx) hoặc CSV (.csv) hợp lệ.");
        }

        await using var stream = file.OpenReadStream();
        var result = await _userManagementService.ImportStudentsAsync(
            stream,
            file.FileName,
            classId,
            passwordMode,
            _currentUser.UserId,
            cancellationToken);
        return Ok(result);
    }

    private Guid RequireCurrentUserId()
        => _currentUser.UserId ?? throw new UnauthorizedException("Token xác thực không hợp lệ.");
}
