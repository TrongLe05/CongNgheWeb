using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CongNgheWeb.API.Controllers;

public sealed record SignedUrlResponse(string SignedUrl, int ExpiresInSeconds);

[ApiController]
[Route("api/v1/files")]
[Authorize]
public sealed class FilesController : ControllerBase
{
    private readonly IFileStorageService _fileStorageService;
    private readonly ICurrentUserService _currentUser;
    private readonly IActivityRepository _activityRepository;

    public FilesController(
        IFileStorageService fileStorageService,
        ICurrentUserService currentUser,
        IActivityRepository activityRepository)
    {
        _fileStorageService = fileStorageService;
        _currentUser = currentUser;
        _activityRepository = activityRepository;
    }

    [HttpPost("upload")]
    [RequestSizeLimit(10_485_760)]
    [ProducesResponseType(typeof(FileUploadResult), StatusCodes.Status201Created)]
    public async Task<ActionResult<FileUploadResult>> Upload(
        [FromForm] IFormFile? file,
        [FromForm] string? folder,
        [FromForm] Guid? activityId,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            throw new BadRequestException("Vui lòng chọn tệp cần tải lên.");
        }

        var userId = _currentUser.UserId
            ?? throw new UnauthorizedException("Token xác thực không hợp lệ.");

        var normalizedFolder = (folder ?? string.Empty).Trim().ToLowerInvariant();
        string targetFolder;

        switch (normalizedFolder)
        {
            case "avatars":
                targetFolder = $"avatars/{userId}";
                break;

            case "covers":
                if (!_currentUser.HasPermission("activities.create") &&
                    !_currentUser.HasPermission("activities.manage"))
                {
                    throw new ForbiddenException("Bạn không có quyền tải ảnh bìa hoạt động.");
                }

                if (!activityId.HasValue || activityId.Value == Guid.Empty)
                {
                    throw new BadRequestException("activityId là bắt buộc khi tải ảnh bìa hoạt động.");
                }

                await EnsureActivityManagementScopeAsync(activityId.Value, userId, allowDraftCreation: true, cancellationToken);
                targetFolder = $"covers/{activityId.Value}";
                break;

            case "evidences":
                if (!activityId.HasValue || activityId.Value == Guid.Empty)
                {
                    throw new BadRequestException("activityId là bắt buộc khi tải minh chứng điểm danh.");
                }

                targetFolder = $"evidences/{activityId.Value}/{userId}";
                break;

            default:
                throw new BadRequestException("Thư mục lưu trữ chỉ chấp nhận avatars, covers hoặc evidences.");
        }

        await using var stream = file.OpenReadStream();
        var result = await _fileStorageService.UploadAsync(
            stream,
            targetFolder,
            file.FileName,
            file.ContentType,
            cancellationToken);

        return StatusCode(StatusCodes.Status201Created, result);
    }

    [HttpGet("signed-url")]
    [ProducesResponseType(typeof(SignedUrlResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<SignedUrlResponse>> GetSignedUrl(
        [FromQuery] string? path,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(path) ||
            path.Contains("..", StringComparison.Ordinal) ||
            path.Contains('\\'))
        {
            throw new BadRequestException("Đường dẫn tệp không hợp lệ.");
        }

        var userId = _currentUser.UserId
            ?? throw new UnauthorizedException("Token xác thực không hợp lệ.");

        var cleanPath = path.TrimStart('/');
        var segments = cleanPath.Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (segments.Length < 2)
        {
            throw new BadRequestException("Đường dẫn tệp không hợp lệ.");
        }

        var rootFolder = segments[0].ToLowerInvariant();
        if (rootFolder is not ("avatars" or "covers" or "evidences"))
        {
            throw new BadRequestException("Đường dẫn tệp không hợp lệ.");
        }

        if (rootFolder == "evidences")
        {
            // Expected format: evidences/{activityId}/{ownerUserId}/{fileName}
            var canReview = _currentUser.HasPermission("attendance.manage") ||
                            _currentUser.HasPermission("activities.manage");

            var isOwner = segments.Length >= 4 &&
                          Guid.TryParse(segments[2], out var ownerId) &&
                          ownerId == userId;

            if (!isOwner)
            {
                if (!canReview || segments.Length < 4 || !Guid.TryParse(segments[1], out var evidenceActivityId))
                {
                    throw new ForbiddenException("Bạn không có quyền xem tệp minh chứng của sinh viên khác.");
                }

                await EnsureActivityManagementScopeAsync(evidenceActivityId, userId, allowDraftCreation: false, cancellationToken);
            }
        }

        const int expiresInSeconds = 300;
        var signedUrl = await _fileStorageService.CreateSignedUrlAsync(
            cleanPath,
            expiresInSeconds,
            cancellationToken);

        return Ok(new SignedUrlResponse(signedUrl, expiresInSeconds));
    }

    private async Task EnsureActivityManagementScopeAsync(
        Guid activityId,
        Guid userId,
        bool allowDraftCreation,
        CancellationToken cancellationToken)
    {
        var activity = await _activityRepository.GetByIdWithDetailsAsync(activityId, cancellationToken);
        if (activity is null)
        {
            if (allowDraftCreation && _currentUser.HasPermission("activities.create"))
            {
                return;
            }

            throw new NotFoundException("Không tìm thấy hoạt động tương ứng.");
        }

        if (_currentUser.IsSchoolWideAdmin)
        {
            return;
        }

        if (activity.FacultyId.HasValue && _currentUser.CanManageFaculty(activity.FacultyId.Value))
        {
            return;
        }

        if (!activity.FacultyId.HasValue && activity.CreatedBy == userId)
        {
            return;
        }

        throw new ForbiddenException("Bạn không có quyền thao tác trên tệp của hoạt động ngoài phạm vi phụ trách.");
    }
}
