using System.Text.Json;
using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Activities.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Features.Activities.Services;

public sealed class ActivityService : IActivityService
{
    private static readonly HashSet<string> AllowedWhitelistRuleTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "COHORT", "FACULTY", "ROLE", "USER"
    };

    private static readonly HashSet<string> DeletableStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "DRAFT", "PENDING", "REJECTED"
    };

    private static readonly HashSet<string> LockedStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "IN_PROGRESS", "ENDED"
    };

    private readonly IActivityRepository _activityRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService _currentUser;
    private readonly IRealtimePublisher _realtimePublisher;
    private readonly IAuditWriter _auditWriter;
    private readonly IMandatoryAssignmentService _mandatoryAssignmentService;
    private readonly TimeProvider _timeProvider;

    public ActivityService(
        IActivityRepository activityRepository,
        IUnitOfWork unitOfWork,
        ICurrentUserService currentUser,
        IRealtimePublisher realtimePublisher,
        IAuditWriter auditWriter,
        IMandatoryAssignmentService mandatoryAssignmentService,
        TimeProvider? timeProvider = null)
    {
        _activityRepository = activityRepository;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
        _realtimePublisher = realtimePublisher;
        _auditWriter = auditWriter;
        _mandatoryAssignmentService = mandatoryAssignmentService;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public Task<PagedResult<ActivitySummaryDto>> GetActivitiesAsync(
        ActivityQueryParams query,
        CancellationToken cancellationToken = default)
    {
        var normalized = NormalizeQuery(query);
        var includeUnpublished = CanViewUnpublished();
        return _activityRepository.GetActivitiesAsync(
            normalized,
            isArchived: false,
            includeUnpublished: includeUnpublished,
            currentUserId: _currentUser.UserId,
            facultyScopes: _currentUser.FacultyScopes,
            isSchoolWideAdmin: _currentUser.IsSchoolWideAdmin,
            cancellationToken: cancellationToken);
    }

    public Task<PagedResult<ActivitySummaryDto>> GetArchivedActivitiesAsync(
        ActivityQueryParams query,
        CancellationToken cancellationToken = default)
    {
        var normalized = NormalizeQuery(query);
        return _activityRepository.GetActivitiesAsync(
            normalized,
            isArchived: true,
            includeUnpublished: false,
            currentUserId: _currentUser.UserId,
            facultyScopes: _currentUser.FacultyScopes,
            isSchoolWideAdmin: _currentUser.IsSchoolWideAdmin,
            cancellationToken: cancellationToken);
    }

    public async Task<ActivityDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var activity = await _activityRepository.GetByIdWithDetailsAsync(id, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {id}.");

        if (IsUnpublishedStatus(activity.Status) && !CanManageActivity(activity))
        {
            throw new ForbiddenException("Bạn không có quyền xem hoạt động chưa được công bố này.");
        }

        var registeredCount = await _activityRepository.GetActiveRegisteredCountAsync(id, cancellationToken);
        var waitlistedCount = await _activityRepository.GetWaitlistedCountAsync(id, cancellationToken);
        return MapToDetailDto(activity, registeredCount, waitlistedCount);
    }

    public async Task<ActivityDetailDto> CreateAsync(CreateActivityRequest request, CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        ValidateActivityInput(
            request.Title,
            request.LocationName,
            request.Latitude,
            request.Longitude,
            request.GeofenceRadiusMeters,
            request.StartTime,
            request.EndTime,
            request.RegistrationOpenAt,
            request.RegistrationCloseAt,
            request.MaxParticipants,
            request.SocialWorkDays,
            request.Whitelists);

        EnsureCreateScope(request.FacultyId);
        await EnsureReferencesExistAsync(request.FacultyId, request.SemesterId, request.CategoryId, cancellationToken);

        var now = _timeProvider.GetUtcNow();
        var canPublishDirectly = CanPublishDirectly();

        string status;
        Guid? approvedBy = null;
        DateTimeOffset? approvedAt = null;

        if (request.IsDraft)
        {
            status = "DRAFT";
        }
        else if (canPublishDirectly)
        {
            status = DeterminePublishedStatus(request.RegistrationOpenAt, request.RegistrationCloseAt, request.StartTime, request.EndTime, now);
            approvedBy = userId;
            approvedAt = now;
        }
        else
        {
            status = "PENDING";
        }

        var activity = new Activity
        {
            Title = request.Title.Trim(),
            Description = TrimOrNull(request.Description),
            CoverImageUrl = TrimOrNull(request.CoverImageUrl),
            FacultyId = request.FacultyId,
            OrganizerUnitName = TrimOrNull(request.OrganizerUnitName),
            SemesterId = request.SemesterId,
            CategoryId = request.CategoryId,
            LocationName = request.LocationName.Trim(),
            Latitude = request.Latitude,
            Longitude = request.Longitude,
            GeofenceRadiusMeters = request.GeofenceRadiusMeters,
            StartTime = request.StartTime.ToUniversalTime(),
            EndTime = request.EndTime.ToUniversalTime(),
            RegistrationOpenAt = request.RegistrationOpenAt?.ToUniversalTime(),
            RegistrationCloseAt = request.RegistrationCloseAt?.ToUniversalTime(),
            MaxParticipants = request.MaxParticipants,
            SocialWorkDays = request.SocialWorkDays,
            IsMandatory = request.IsMandatory,
            TargetScope = request.TargetScope.HasValue ? request.TargetScope.Value.GetRawText() : null,
            Status = status,
            IsArchived = false,
            CreatedBy = userId,
            ApprovedBy = approvedBy,
            ApprovedAt = approvedAt,
            CreatedAt = now
        };

        if (request.Whitelists is { Count: > 0 })
        {
            foreach (var rule in request.Whitelists)
            {
                activity.Whitelists.Add(MapWhitelistInput(activity.Id, rule));
            }
        }

        await _unitOfWork.Repository<Activity>().AddAsync(activity, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            userId,
            "ACTIVITY_CREATE",
            "Activity",
            activity.Id.ToString(),
            beforeData: null,
            afterData: new { activity.Title, activity.Status, activity.FacultyId, activity.IsMandatory },
            cancellationToken: cancellationToken);

        if (IsPublishedStatus(activity.Status) && activity.IsMandatory)
        {
            await _mandatoryAssignmentService.AssignForActivityAsync(activity.Id, cancellationToken);
        }

        await _realtimePublisher.PublishToAllAsync(
            "ActivitiesChanged",
            new { activityId = activity.Id, action = "CREATED", status = activity.Status },
            cancellationToken);

        return MapToDetailDto(activity, 0, 0);
    }

    public async Task<ActivityDetailDto> UpdateAsync(Guid id, UpdateActivityRequest request, CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        var activity = await _activityRepository.GetByIdWithDetailsAsync(id, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {id}.");

        EnsureManageScope(activity);

        if (string.Equals(activity.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException("Không thể chỉnh sửa hoạt động đã bị hủy.");
        }

        ValidateActivityInput(
            request.Title,
            request.LocationName,
            request.Latitude,
            request.Longitude,
            request.GeofenceRadiusMeters,
            request.StartTime,
            request.EndTime,
            request.RegistrationOpenAt,
            request.RegistrationCloseAt,
            request.MaxParticipants,
            request.SocialWorkDays,
            request.Whitelists);

        if (request.FacultyId != activity.FacultyId)
        {
            EnsureCreateScope(request.FacultyId);
        }

        if (LockedStatuses.Contains(activity.Status))
        {
            var startChanged = Math.Abs((request.StartTime.ToUniversalTime() - activity.StartTime.ToUniversalTime()).TotalSeconds) >= 60;
            var endChanged = Math.Abs((request.EndTime.ToUniversalTime() - activity.EndTime.ToUniversalTime()).TotalSeconds) >= 60;
            if (request.SocialWorkDays != activity.SocialWorkDays || startChanged || endChanged)
            {
                throw new ConflictException(
                    "Không thể thay đổi thời gian diễn ra hoặc số ngày CTXH khi hoạt động đang diễn ra hoặc đã kết thúc.");
            }
        }

        var currentRegisteredCount = await _activityRepository.GetActiveRegisteredCountAsync(id, cancellationToken);
        if (request.MaxParticipants < currentRegisteredCount)
        {
            throw new ConflictException(
                $"Số lượng tối đa ({request.MaxParticipants}) không được nhỏ hơn số sinh viên đã đăng ký hiện tại ({currentRegisteredCount}).");
        }

        await EnsureReferencesExistAsync(request.FacultyId, request.SemesterId, request.CategoryId, cancellationToken);

        var beforeSnapshot = new
        {
            activity.Title,
            activity.StartTime,
            activity.EndTime,
            activity.MaxParticipants,
            activity.SocialWorkDays,
            activity.Status
        };

        activity.Title = request.Title.Trim();
        activity.Description = TrimOrNull(request.Description);
        activity.CoverImageUrl = TrimOrNull(request.CoverImageUrl);
        activity.FacultyId = request.FacultyId;
        activity.OrganizerUnitName = TrimOrNull(request.OrganizerUnitName);
        activity.SemesterId = request.SemesterId;
        activity.CategoryId = request.CategoryId;
        activity.LocationName = request.LocationName.Trim();
        activity.Latitude = request.Latitude;
        activity.Longitude = request.Longitude;
        activity.GeofenceRadiusMeters = request.GeofenceRadiusMeters;
        activity.StartTime = request.StartTime.ToUniversalTime();
        activity.EndTime = request.EndTime.ToUniversalTime();
        activity.RegistrationOpenAt = request.RegistrationOpenAt?.ToUniversalTime();
        activity.RegistrationCloseAt = request.RegistrationCloseAt?.ToUniversalTime();
        activity.MaxParticipants = request.MaxParticipants;
        activity.SocialWorkDays = request.SocialWorkDays;
        activity.IsMandatory = request.IsMandatory;
        activity.TargetScope = request.TargetScope.HasValue ? request.TargetScope.Value.GetRawText() : null;

        _unitOfWork.Repository<Activity>().Update(activity);

        // Replace whitelists AFTER Update(activity) so EF Core does not overwrite newly Added whitelists to Modified
        if (request.Whitelists is not null)
        {
            var newRules = request.Whitelists.Select(r => MapWhitelistInput(activity.Id, r)).ToList();
            _activityRepository.ReplaceWhitelists(activity, newRules);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            userId,
            "ACTIVITY_UPDATE",
            "Activity",
            activity.Id.ToString(),
            beforeData: beforeSnapshot,
            afterData: new
            {
                activity.Title,
                activity.StartTime,
                activity.EndTime,
                activity.MaxParticipants,
                activity.SocialWorkDays,
                activity.Status
            },
            cancellationToken: cancellationToken);

        await _realtimePublisher.PublishToAllAsync(
            "ActivitiesChanged",
            new { activityId = activity.Id, action = "UPDATED", status = activity.Status },
            cancellationToken);

        var waitlistedCount = await _activityRepository.GetWaitlistedCountAsync(id, cancellationToken);
        return MapToDetailDto(activity, currentRegisteredCount, waitlistedCount);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        var activity = await _activityRepository.GetByIdWithDetailsAsync(id, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {id}.");

        EnsureManageScope(activity);

        if (string.Equals(activity.Status, "ENDED", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException("Không được phép xóa hoạt động đã kết thúc.");
        }

        if (!DeletableStatuses.Contains(activity.Status))
        {
            throw new ConflictException($"Chỉ được phép xóa hoạt động ở trạng thái DRAFT, PENDING hoặc REJECTED (hiện tại: {activity.Status}).");
        }

        _unitOfWork.Repository<Activity>().Remove(activity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            userId,
            "ACTIVITY_DELETE",
            "Activity",
            activity.Id.ToString(),
            beforeData: new { activity.Title, activity.Status },
            afterData: null,
            cancellationToken: cancellationToken);

        await _realtimePublisher.PublishToAllAsync(
            "ActivitiesChanged",
            new { activityId = activity.Id, action = "DELETED" },
            cancellationToken);
    }

    public async Task<ActivityDetailDto> SubmitAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        var activity = await _activityRepository.GetByIdWithDetailsAsync(id, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {id}.");

        EnsureManageScope(activity);

        if (!string.Equals(activity.Status, "DRAFT", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(activity.Status, "REJECTED", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException($"Chỉ có thể gửi duyệt hoạt động ở trạng thái DRAFT hoặc REJECTED (hiện tại: {activity.Status}).");
        }

        var oldStatus = activity.Status;
        activity.Status = "PENDING";
        activity.RejectionReason = null;

        _unitOfWork.Repository<Activity>().Update(activity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            userId,
            "ACTIVITY_SUBMIT",
            "Activity",
            activity.Id.ToString(),
            beforeData: new { Status = oldStatus },
            afterData: new { activity.Status },
            cancellationToken: cancellationToken);

        await _realtimePublisher.PublishToAllAsync(
            "ActivitiesChanged",
            new { activityId = activity.Id, action = "SUBMITTED", status = activity.Status },
            cancellationToken);

        var registeredCount = await _activityRepository.GetActiveRegisteredCountAsync(id, cancellationToken);
        var waitlistedCount = await _activityRepository.GetWaitlistedCountAsync(id, cancellationToken);
        return MapToDetailDto(activity, registeredCount, waitlistedCount);
    }

    public async Task<ActivityDetailDto> ApproveAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        var activity = await _activityRepository.GetByIdWithDetailsAsync(id, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {id}.");

        EnsureApproveScope(activity);

        if (!string.Equals(activity.Status, "PENDING", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException($"Chỉ có thể duyệt hoạt động đang ở trạng thái PENDING (hiện tại: {activity.Status}).");
        }

        var now = _timeProvider.GetUtcNow();
        activity.Status = DeterminePublishedStatus(
            activity.RegistrationOpenAt,
            activity.RegistrationCloseAt,
            activity.StartTime,
            activity.EndTime,
            now);
        activity.ApprovedBy = userId;
        activity.ApprovedAt = now;
        activity.RejectionReason = null;

        _unitOfWork.Repository<Activity>().Update(activity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            userId,
            "ACTIVITY_APPROVE",
            "Activity",
            activity.Id.ToString(),
            beforeData: new { Status = "PENDING" },
            afterData: new { activity.Status, activity.ApprovedBy, activity.ApprovedAt },
            cancellationToken: cancellationToken);

        if (activity.IsMandatory)
        {
            await _mandatoryAssignmentService.AssignForActivityAsync(activity.Id, cancellationToken);
        }

        await _realtimePublisher.PublishToUserAsync(
            activity.CreatedBy,
            "ActivityApproved",
            new { activityId = activity.Id, title = activity.Title, status = activity.Status },
            cancellationToken);

        await _realtimePublisher.PublishToAllAsync(
            "ActivitiesChanged",
            new { activityId = activity.Id, action = "APPROVED", status = activity.Status },
            cancellationToken);

        var registeredCount = await _activityRepository.GetActiveRegisteredCountAsync(id, cancellationToken);
        var waitlistedCount = await _activityRepository.GetWaitlistedCountAsync(id, cancellationToken);
        return MapToDetailDto(activity, registeredCount, waitlistedCount);
    }

    public async Task<ActivityDetailDto> RejectAsync(Guid id, RejectActivityRequest request, CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            throw new BadRequestException("Vui lòng nhập lý do từ chối hoạt động.");
        }

        var activity = await _activityRepository.GetByIdWithDetailsAsync(id, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {id}.");

        EnsureApproveScope(activity);

        if (!string.Equals(activity.Status, "PENDING", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException($"Chỉ có thể từ chối hoạt động đang ở trạng thái PENDING (hiện tại: {activity.Status}).");
        }

        activity.Status = "REJECTED";
        activity.RejectionReason = request.Reason.Trim();

        _unitOfWork.Repository<Activity>().Update(activity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            userId,
            "ACTIVITY_REJECT",
            "Activity",
            activity.Id.ToString(),
            beforeData: new { Status = "PENDING" },
            afterData: new { activity.Status, activity.RejectionReason },
            cancellationToken: cancellationToken);

        await _realtimePublisher.PublishToUserAsync(
            activity.CreatedBy,
            "ActivityRejected",
            new { activityId = activity.Id, title = activity.Title, reason = activity.RejectionReason },
            cancellationToken);

        await _realtimePublisher.PublishToAllAsync(
            "ActivitiesChanged",
            new { activityId = activity.Id, action = "REJECTED", status = activity.Status },
            cancellationToken);

        var registeredCount = await _activityRepository.GetActiveRegisteredCountAsync(id, cancellationToken);
        var waitlistedCount = await _activityRepository.GetWaitlistedCountAsync(id, cancellationToken);
        return MapToDetailDto(activity, registeredCount, waitlistedCount);
    }

    public async Task<ActivityDetailDto> CancelAsync(Guid id, CancelActivityRequest request, CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            throw new BadRequestException("Vui lòng nhập lý do hủy hoạt động.");
        }

        var activity = await _activityRepository.GetByIdWithDetailsAsync(id, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {id}.");

        EnsureManageScope(activity);

        if (string.Equals(activity.Status, "ENDED", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(activity.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException($"Không thể hủy hoạt động đang ở trạng thái {activity.Status}.");
        }

        var oldStatus = activity.Status;
        var reason = request.Reason.Trim();
        activity.Status = "CANCELLED";
        activity.CancellationReason = reason;

        var registrations = await _activityRepository.GetRegistrationsToCancelAsync(id, cancellationToken);
        foreach (var reg in registrations)
        {
            reg.Status = "CANCELLED";
            reg.CancelReason = $"Hoạt động bị hủy: {reason}";
        }

        _unitOfWork.Repository<Activity>().Update(activity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            userId,
            "ACTIVITY_CANCEL",
            "Activity",
            activity.Id.ToString(),
            beforeData: new { Status = oldStatus },
            afterData: new { activity.Status, activity.CancellationReason, CancelledRegistrations = registrations.Count },
            cancellationToken: cancellationToken);

        var payload = new
        {
            activityId = activity.Id,
            title = activity.Title,
            reason
        };

        await _realtimePublisher.PublishToActivityAsync(activity.Id, "ActivityCancelled", payload, cancellationToken);
        await _realtimePublisher.PublishToAllAsync(
            "ActivitiesChanged",
            new { activityId = activity.Id, action = "CANCELLED", status = activity.Status },
            cancellationToken);
        foreach (var reg in registrations)
        {
            await _realtimePublisher.PublishToUserAsync(reg.UserId, "ActivityCancelled", payload, cancellationToken);
        }

        return MapToDetailDto(activity, 0, 0);
    }

    private Guid RequireCurrentUserId()
        => _currentUser.UserId ?? throw new UnauthorizedException("Người dùng chưa đăng nhập.");

    private bool CanPublishDirectly()
    {
        if (_currentUser.IsSchoolWideAdmin) return true;
        return _currentUser.Roles.Any(r =>
            string.Equals(r, "ADMIN", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(r, "ORGANIZER", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(r, "EXTERNAL", StringComparison.OrdinalIgnoreCase));
    }

    private bool CanViewUnpublished()
    {
        if (_currentUser.IsSchoolWideAdmin) return true;
        return _currentUser.Roles.Any(r =>
            string.Equals(r, "ADMIN", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(r, "ORGANIZER", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(r, "STAFF", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(r, "EXTERNAL", StringComparison.OrdinalIgnoreCase));
    }

    private bool IsExternalOnly()
    {
        return !_currentUser.IsSchoolWideAdmin &&
               _currentUser.FacultyScopes.Count == 0 &&
               _currentUser.Roles.Any(r => string.Equals(r, "EXTERNAL", StringComparison.OrdinalIgnoreCase));
    }

    private void EnsureCreateScope(Guid? facultyId)
    {
        if (_currentUser.IsSchoolWideAdmin) return;

        if (IsExternalOnly())
        {
            if (facultyId.HasValue)
            {
                throw new ForbiddenException("Đơn vị bên ngoài không được tạo hoạt động gắn với Khoa nội bộ.");
            }
            return;
        }

        if (!facultyId.HasValue || !_currentUser.CanManageFaculty(facultyId.Value))
        {
            throw new ForbiddenException("Bạn chỉ được phép tạo hoạt động trong phạm vi Khoa được phân công.");
        }
    }

    private bool CanManageActivity(Activity activity)
    {
        if (_currentUser.IsSchoolWideAdmin) return true;
        if (activity.FacultyId.HasValue && _currentUser.CanManageFaculty(activity.FacultyId.Value)) return true;
        if (!activity.FacultyId.HasValue && _currentUser.UserId.HasValue && activity.CreatedBy == _currentUser.UserId.Value) return true;
        return false;
    }

    private void EnsureManageScope(Activity activity)
    {
        if (!CanManageActivity(activity))
        {
            throw new ForbiddenException("Bạn không có quyền quản lý hoạt động ngoài phạm vi được phân công.");
        }
    }

    private void EnsureApproveScope(Activity activity)
    {
        if (_currentUser.IsSchoolWideAdmin) return;
        if (activity.FacultyId.HasValue && _currentUser.CanManageFaculty(activity.FacultyId.Value)) return;

        throw new ForbiddenException("Bạn không có quyền duyệt hoặc từ chối hoạt động ngoài phạm vi Khoa.");
    }

    private async Task EnsureReferencesExistAsync(
        Guid? facultyId,
        Guid semesterId,
        Guid categoryId,
        CancellationToken cancellationToken)
    {
        if (facultyId.HasValue && !await _activityRepository.FacultyExistsAsync(facultyId.Value, cancellationToken))
        {
            throw new NotFoundException($"Không tìm thấy Khoa với mã {facultyId.Value}.");
        }

        if (!await _activityRepository.SemesterExistsAsync(semesterId, cancellationToken))
        {
            throw new NotFoundException($"Không tìm thấy Học kỳ với mã {semesterId}.");
        }

        if (!await _activityRepository.CategoryExistsAsync(categoryId, cancellationToken))
        {
            throw new NotFoundException($"Không tìm thấy Loại hoạt động với mã {categoryId}.");
        }
    }

    private static void ValidateActivityInput(
        string title,
        string locationName,
        double latitude,
        double longitude,
        int geofenceRadiusMeters,
        DateTimeOffset startTime,
        DateTimeOffset endTime,
        DateTimeOffset? registrationOpenAt,
        DateTimeOffset? registrationCloseAt,
        int maxParticipants,
        decimal socialWorkDays,
        IReadOnlyList<ActivityWhitelistInput>? whitelists)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            throw new BadRequestException("Tên hoạt động không được để trống.");
        }

        if (string.IsNullOrWhiteSpace(locationName))
        {
            throw new BadRequestException("Tên địa điểm không được để trống.");
        }

        if (latitude is < -90 or > 90)
        {
            throw new BadRequestException("Vĩ độ (latitude) phải nằm trong khoảng [-90, 90].");
        }

        if (longitude is < -180 or > 180)
        {
            throw new BadRequestException("Kinh độ (longitude) phải nằm trong khoảng [-180, 180].");
        }

        if (geofenceRadiusMeters <= 0)
        {
            throw new BadRequestException("Bán kính điểm danh hợp lệ phải lớn hơn 0 mét.");
        }

        if (socialWorkDays <= 0)
        {
            throw new BadRequestException("Số ngày CTXH phải lớn hơn 0.");
        }

        if (maxParticipants <= 0)
        {
            throw new BadRequestException("Số lượng sinh viên tối đa phải lớn hơn 0.");
        }

        if (startTime >= endTime)
        {
            throw new BadRequestException("Thời gian bắt đầu phải nhỏ hơn thời gian kết thúc.");
        }

        if (registrationOpenAt.HasValue != registrationCloseAt.HasValue)
        {
            throw new BadRequestException("Phải cung cấp cả thời gian mở và đóng đăng ký.");
        }

        if (registrationOpenAt.HasValue && registrationCloseAt.HasValue)
        {
            if (registrationOpenAt.Value >= registrationCloseAt.Value)
            {
                throw new BadRequestException("Thời gian mở đăng ký phải nhỏ hơn thời gian đóng đăng ký.");
            }

            if (registrationCloseAt.Value > startTime)
            {
                throw new BadRequestException("Thời gian đóng đăng ký không được lớn hơn thời gian bắt đầu hoạt động.");
            }
        }

        if (whitelists is { Count: > 0 })
        {
            foreach (var rule in whitelists)
            {
                if (!AllowedWhitelistRuleTypes.Contains(rule.RuleType))
                {
                    throw new BadRequestException($"Loại quy tắc Whitelist không hợp lệ: {rule.RuleType}.");
                }

                if (string.IsNullOrWhiteSpace(rule.TargetValue))
                {
                    throw new BadRequestException("Giá trị đối tượng Whitelist không được để trống.");
                }

                if (rule.SeparateQuotaLimit.HasValue && rule.SeparateQuotaLimit.Value <= 0)
                {
                    throw new BadRequestException("Giới hạn suất riêng (separateQuotaLimit) phải lớn hơn 0.");
                }
            }
        }
    }

    internal static string DeterminePublishedStatus(
        DateTimeOffset? registrationOpenAt,
        DateTimeOffset? registrationCloseAt,
        DateTimeOffset startTime,
        DateTimeOffset endTime,
        DateTimeOffset now)
    {
        if (now >= endTime) return "ENDED";
        if (now >= startTime) return "IN_PROGRESS";

        if (registrationOpenAt.HasValue && registrationCloseAt.HasValue)
        {
            if (now >= registrationCloseAt.Value) return "REGISTRATION_CLOSED";
            if (now >= registrationOpenAt.Value) return "REGISTRATION_OPEN";
        }

        return "UPCOMING";
    }

    private static bool IsUnpublishedStatus(string status)
        => string.Equals(status, "DRAFT", StringComparison.OrdinalIgnoreCase) ||
           string.Equals(status, "PENDING", StringComparison.OrdinalIgnoreCase) ||
           string.Equals(status, "REJECTED", StringComparison.OrdinalIgnoreCase);

    private static bool IsPublishedStatus(string status)
        => !IsUnpublishedStatus(status) && !string.Equals(status, "CANCELLED", StringComparison.OrdinalIgnoreCase);

    private static ActivityWhitelist MapWhitelistInput(Guid activityId, ActivityWhitelistInput input)
        => new()
        {
            ActivityId = activityId,
            RuleType = input.RuleType.Trim().ToUpperInvariant(),
            TargetValue = input.TargetValue.Trim(),
            EarlyAccessStartAt = input.EarlyAccessStartAt?.ToUniversalTime(),
            IsSeparateQuota = input.IsSeparateQuota,
            SeparateQuotaLimit = input.IsSeparateQuota ? input.SeparateQuotaLimit : null
        };

    private static ActivityQueryParams NormalizeQuery(ActivityQueryParams query)
    {
        var page = query.Page < 1 ? 1 : query.Page;
        var pageSize = query.PageSize switch
        {
            < 1 => 12,
            > 100 => 100,
            _ => query.PageSize
        };
        return query with { Page = page, PageSize = pageSize };
    }

    private static string? TrimOrNull(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static JsonElement? ParseJsonOrNull(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            using var doc = JsonDocument.Parse(json);
            return doc.RootElement.Clone();
        }
        catch
        {
            return null;
        }
    }

    private static ActivityDetailDto MapToDetailDto(Activity activity, int registeredCount, int waitlistedCount)
        => new(
            activity.Id,
            activity.Title,
            activity.Description,
            activity.CoverImageUrl,
            activity.FacultyId,
            activity.Faculty?.Name,
            activity.OrganizerUnitName,
            activity.SemesterId,
            activity.Semester?.Name,
            activity.CategoryId,
            activity.Category?.Name,
            activity.LocationName,
            activity.Latitude,
            activity.Longitude,
            activity.GeofenceRadiusMeters,
            activity.StartTime,
            activity.EndTime,
            activity.RegistrationOpenAt,
            activity.RegistrationCloseAt,
            activity.MaxParticipants,
            registeredCount,
            waitlistedCount,
            activity.SocialWorkDays,
            activity.IsMandatory,
            ParseJsonOrNull(activity.TargetScope),
            activity.Status,
            activity.RejectionReason,
            activity.CancellationReason,
            activity.IsArchived,
            activity.ArchivedAt,
            activity.CreatedBy,
            activity.ApprovedBy,
            activity.ApprovedAt,
            activity.CreatedAt,
            activity.Whitelists.Select(w => new ActivityWhitelistRuleDto(
                w.Id,
                w.RuleType,
                w.TargetValue,
                w.EarlyAccessStartAt,
                w.IsSeparateQuota,
                w.SeparateQuotaLimit)).ToList());
}
