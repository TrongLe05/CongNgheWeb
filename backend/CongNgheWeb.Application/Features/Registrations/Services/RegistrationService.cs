using System.Text.Json;
using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Activities.DTOs;
using CongNgheWeb.Application.Features.Registrations.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Features.Registrations.Services;

public sealed class RegistrationService : IRegistrationService
{
    private static readonly HashSet<string> AllowedWhitelistRuleTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "COHORT", "FACULTY", "ROLE", "USER"
    };

    private static readonly HashSet<string> NonRegistrableStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "DRAFT", "PENDING", "REJECTED", "REGISTRATION_CLOSED", "IN_PROGRESS", "ENDED", "CANCELLED"
    };

    private readonly IRegistrationRepository _registrationRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUserService _currentUser;
    private readonly IRealtimePublisher _realtimePublisher;
    private readonly IAuditWriter _auditWriter;
    private readonly IRegistrationExcelExporter _excelExporter;
    private readonly TimeProvider _timeProvider;

    public RegistrationService(
        IRegistrationRepository registrationRepository,
        IUnitOfWork unitOfWork,
        ICurrentUserService currentUser,
        IRealtimePublisher realtimePublisher,
        IAuditWriter auditWriter,
        IRegistrationExcelExporter excelExporter,
        TimeProvider? timeProvider = null)
    {
        _registrationRepository = registrationRepository;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
        _realtimePublisher = realtimePublisher;
        _auditWriter = auditWriter;
        _excelExporter = excelExporter;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public async Task<RegistrationResultDto> RegisterAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        var userContext = await _registrationRepository.GetUserContextAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy thông tin tài khoản người dùng.");

        var now = _timeProvider.GetUtcNow();

        await using var tx = await _unitOfWork.BeginTransactionAsync(cancellationToken);

        var activity = await _registrationRepository.GetActivityForUpdateAsync(activityId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {activityId}.");

        if (NonRegistrableStatuses.Contains(activity.Status) || activity.IsArchived)
        {
            throw new BadRequestException($"Hoạt động hiện ở trạng thái {activity.Status}, không thể đăng ký.");
        }

        if (!MatchesTargetScope(activity.TargetScope, userContext))
        {
            throw new ForbiddenException("Bạn không thuộc đối tượng áp dụng của hoạt động này.");
        }

        var matchingWhitelists = activity.Whitelists
            .Where(w => MatchesWhitelistRule(w, userContext))
            .ToList();

        ValidateRegistrationWindow(activity, matchingWhitelists, now);

        var existing = await _registrationRepository.GetRegistrationAsync(activityId, userId, cancellationToken);
        if (existing is not null && !string.Equals(existing.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException("Bạn đã đăng ký hoạt động này trước đó.");
        }

        var overlappingTitle = await _registrationRepository.FindOverlappingActivityTitleAsync(
            userId, activityId, activity.StartTime, activity.EndTime, cancellationToken);
        if (!string.IsNullOrWhiteSpace(overlappingTitle))
        {
            throw new ConflictException($"Bạn đã đăng ký một hoạt động khác trùng khung giờ này ({overlappingTitle}).");
        }

        string registrationType;
        string status;
        int? waitlistPosition = null;

        var separateQuotaRule = matchingWhitelists.FirstOrDefault(w => w.IsSeparateQuota);
        if (separateQuotaRule is not null)
        {
            var separateCount = await _registrationRepository.CountSeparateQuotaRegisteredAsync(activityId, cancellationToken);
            if (separateQuotaRule.SeparateQuotaLimit.HasValue && separateCount >= separateQuotaRule.SeparateQuotaLimit.Value)
            {
                throw new ConflictException("Suất riêng (Whitelist) cho hoạt động này đã đủ số lượng.");
            }

            registrationType = "WHITELIST_SEPARATE";
            status = "REGISTERED";
        }
        else
        {
            var normalRegistered = await _registrationRepository.CountNormalRegisteredAsync(activityId, cancellationToken);
            registrationType = "NORMAL";
            if (normalRegistered < activity.MaxParticipants)
            {
                status = "REGISTERED";
            }
            else
            {
                status = "WAITLISTED";
                var waitlistedCount = await _registrationRepository.CountWaitlistedAsync(activityId, cancellationToken);
                waitlistPosition = waitlistedCount + 1;
            }
        }

        ActivityRegistration registration;
        if (existing is not null)
        {
            // Reactivate existing CANCELLED row to avoid UNIQUE (activity_id, user_id) conflict
            existing.RegistrationType = registrationType;
            existing.Status = status;
            existing.RegisteredAt = now;
            existing.CancelReason = null;
            existing.CancelEvidenceUrls = null;
            existing.CancelReviewerNote = null;
            existing.CancelReviewedBy = null;
            _unitOfWork.Repository<ActivityRegistration>().Update(existing);
            registration = existing;
        }
        else
        {
            registration = new ActivityRegistration
            {
                ActivityId = activityId,
                UserId = userId,
                RegistrationType = registrationType,
                Status = status,
                RegisteredAt = now
            };
            await _unitOfWork.Repository<ActivityRegistration>().AddAsync(registration, cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        await _realtimePublisher.PublishToActivityAsync(
            activityId,
            "ActivitySlotsUpdated",
            new { activityId, status, registrationType },
            cancellationToken);

        await _realtimePublisher.PublishToAllAsync(
            "ActivitySlotsUpdated",
            new { activityId, status, registrationType },
            cancellationToken);

        return new RegistrationResultDto(
            registration.Id,
            activityId,
            registration.RegistrationType,
            registration.Status,
            waitlistPosition,
            registration.RegisteredAt);
    }

    public async Task<MyRegistrationStatusDto> GetMyRegistrationAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        var reg = await _registrationRepository.GetRegistrationAsync(activityId, userId, cancellationToken);
        if (reg is null)
        {
            return new MyRegistrationStatusDto(null, null, null, null, null, null, null);
        }

        int? waitlistPos = null;
        if (string.Equals(reg.Status, "WAITLISTED", StringComparison.OrdinalIgnoreCase))
        {
            waitlistPos = await _registrationRepository.GetWaitlistPositionAsync(activityId, userId, cancellationToken);
        }

        return new MyRegistrationStatusDto(
            reg.Id,
            reg.RegistrationType,
            reg.Status,
            waitlistPos,
            reg.CancelReason,
            reg.CancelReviewerNote,
            reg.RegisteredAt);
    }

    public async Task CancelOwnAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        var now = _timeProvider.GetUtcNow();
        Guid? promotedUserId = null;

        await using var tx = await _unitOfWork.BeginTransactionAsync(cancellationToken);

        var activity = await _registrationRepository.GetActivityForUpdateAsync(activityId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {activityId}.");

        var reg = await _registrationRepository.GetRegistrationAsync(activityId, userId, cancellationToken);
        if (reg is null || string.Equals(reg.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase))
        {
            throw new NotFoundException("Bạn chưa đăng ký hoạt động này hoặc đăng ký đã bị hủy.");
        }

        if (!string.Equals(reg.Status, "REGISTERED", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(reg.Status, "WAITLISTED", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException($"Không thể tự hủy đăng ký đang ở trạng thái {reg.Status}.");
        }

        if (activity.IsMandatory || string.Equals(reg.RegistrationType, "MANDATORY", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException("Hoạt động bắt buộc không cho phép tự hủy; vui lòng gửi đơn xin phép vắng kèm minh chứng.");
        }

        if (activity.RegistrationCloseAt.HasValue && now >= activity.RegistrationCloseAt.Value)
        {
            throw new ConflictException("Đã quá thời hạn tự hủy đăng ký; vui lòng gửi đơn xin duyệt hủy.");
        }

        var freesNormalSlot = string.Equals(reg.Status, "REGISTERED", StringComparison.OrdinalIgnoreCase) &&
                              string.Equals(reg.RegistrationType, "NORMAL", StringComparison.OrdinalIgnoreCase);

        reg.Status = "CANCELLED";
        _unitOfWork.Repository<ActivityRegistration>().Update(reg);

        if (freesNormalSlot)
        {
            promotedUserId = await TryPromoteNextWaitlistedAsync(activity, cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        if (promotedUserId.HasValue)
        {
            await _realtimePublisher.PublishToUserAsync(
                promotedUserId.Value,
                "WaitlistPromoted",
                new { activityId, title = activity.Title },
                cancellationToken);
        }

        await _realtimePublisher.PublishToActivityAsync(
            activityId,
            "ActivitySlotsUpdated",
            new { activityId },
            cancellationToken);

        await _realtimePublisher.PublishToAllAsync(
            "ActivitySlotsUpdated",
            new { activityId },
            cancellationToken);
    }

    public async Task<RegistrationResultDto> SubmitCancelRequestAsync(
        Guid activityId,
        CancelRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var userId = RequireCurrentUserId();
        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            throw new BadRequestException("Vui lòng nhập lý do xin hủy hoặc xin phép vắng.");
        }

        var activity = await _registrationRepository.GetActivityWithWhitelistsAsync(activityId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {activityId}.");

        var reg = await _registrationRepository.GetRegistrationAsync(activityId, userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy đăng ký của bạn cho hoạt động này.");

        var now = _timeProvider.GetUtcNow();
        var isMandatory = activity.IsMandatory || string.Equals(reg.RegistrationType, "MANDATORY", StringComparison.OrdinalIgnoreCase);

        if (isMandatory)
        {
            if (now > activity.EndTime.AddHours(24))
            {
                throw new BadRequestException("Đã quá hạn 24 giờ sau khi hoạt động kết thúc để gửi đơn xin phép vắng.");
            }

            if (!string.Equals(reg.Status, "REGISTERED", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(reg.Status, "ABSENT", StringComparison.OrdinalIgnoreCase))
            {
                throw new ConflictException($"Không thể gửi đơn xin phép khi đăng ký đang ở trạng thái {reg.Status}.");
            }
        }
        else
        {
            if (!string.Equals(reg.Status, "REGISTERED", StringComparison.OrdinalIgnoreCase))
            {
                throw new ConflictException($"Không thể gửi đơn xin hủy khi đăng ký đang ở trạng thái {reg.Status}.");
            }
        }

        reg.Status = "CANCEL_PENDING";
        reg.CancelReason = request.Reason.Trim();
        reg.CancelEvidenceUrls = request.EvidenceUrls is { Count: > 0 }
            ? JsonSerializer.Serialize(request.EvidenceUrls)
            : null;
        reg.CancelReviewerNote = null;
        reg.CancelReviewedBy = null;

        _unitOfWork.Repository<ActivityRegistration>().Update(reg);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new RegistrationResultDto(
            reg.Id,
            activityId,
            reg.RegistrationType,
            reg.Status,
            null,
            reg.RegisteredAt);
    }

    public async Task<RegistrationResultDto> ReviewCancelRequestAsync(
        Guid activityId,
        Guid registrationId,
        CancelReviewRequest request,
        CancellationToken cancellationToken = default)
    {
        var reviewerId = RequireCurrentUserId();
        var activity = await _registrationRepository.GetActivityWithWhitelistsAsync(activityId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {activityId}.");

        EnsureManageScope(activity);

        var reg = await _registrationRepository.GetRegistrationByIdAsync(activityId, registrationId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy đăng ký với mã {registrationId}.");

        if (string.Equals(reg.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException("Không thể loại sinh viên đã hoàn thành hoạt động.");
        }

        if (!string.Equals(reg.Status, "CANCEL_PENDING", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException($"Đăng ký không ở trạng thái chờ duyệt hủy/xin phép (hiện tại: {reg.Status}).");
        }

        var isMandatory = activity.IsMandatory || string.Equals(reg.RegistrationType, "MANDATORY", StringComparison.OrdinalIgnoreCase);

        if (request.Approved)
        {
            if (isMandatory)
            {
                reg.Status = "EXCUSED";
                await _registrationRepository.RevokeAbsentWarningsAsync(activityId, reg.UserId, cancellationToken);
            }
            else
            {
                // Approved cancel after registration close does NOT auto-promote Waitlist
                reg.Status = "CANCELLED";
            }
        }
        else
        {
            var hasAbsentWarning = await _registrationRepository.HasAbsentWarningAsync(activityId, reg.UserId, cancellationToken);
            reg.Status = hasAbsentWarning || string.Equals(activity.Status, "ENDED", StringComparison.OrdinalIgnoreCase)
                ? "ABSENT"
                : "REGISTERED";
        }

        reg.CancelReviewerNote = string.IsNullOrWhiteSpace(request.ReviewerNote) ? null : request.ReviewerNote.Trim();
        reg.CancelReviewedBy = reviewerId;

        _unitOfWork.Repository<ActivityRegistration>().Update(reg);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            reviewerId,
            request.Approved ? "REGISTRATION_CANCEL_APPROVE" : "REGISTRATION_CANCEL_REJECT",
            "ActivityRegistration",
            reg.Id.ToString(),
            beforeData: new { Status = "CANCEL_PENDING" },
            afterData: new { reg.Status, reg.CancelReviewerNote },
            cancellationToken: cancellationToken);

        await _realtimePublisher.PublishToUserAsync(
            reg.UserId,
            "CancelRequestReviewed",
            new { activityId, registrationId = reg.Id, approved = request.Approved, status = reg.Status, note = reg.CancelReviewerNote },
            cancellationToken);

        return new RegistrationResultDto(
            reg.Id,
            activityId,
            reg.RegistrationType,
            reg.Status,
            null,
            reg.RegisteredAt);
    }

    public async Task RemoveStudentAsync(
        Guid activityId,
        Guid registrationId,
        RemoveRegistrationRequest request,
        CancellationToken cancellationToken = default)
    {
        var actorId = RequireCurrentUserId();
        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            throw new BadRequestException("Vui lòng nhập lý do loại sinh viên khỏi danh sách.");
        }

        var now = _timeProvider.GetUtcNow();
        Guid? promotedUserId = null;
        Guid removedUserId;
        string activityTitle;

        await using var tx = await _unitOfWork.BeginTransactionAsync(cancellationToken);

        var activity = await _registrationRepository.GetActivityForUpdateAsync(activityId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {activityId}.");

        EnsureManageScope(activity);
        activityTitle = activity.Title;

        var reg = await _registrationRepository.GetRegistrationByIdAsync(activityId, registrationId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy đăng ký với mã {registrationId}.");

        if (string.Equals(reg.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
        {
            throw new ConflictException("Không thể loại sinh viên đã hoàn thành hoạt động.");
        }

        removedUserId = reg.UserId;
        var oldStatus = reg.Status;
        var freesNormalSlot = string.Equals(reg.Status, "REGISTERED", StringComparison.OrdinalIgnoreCase) &&
                              string.Equals(reg.RegistrationType, "NORMAL", StringComparison.OrdinalIgnoreCase) &&
                              (!activity.RegistrationCloseAt.HasValue || now < activity.RegistrationCloseAt.Value);

        var reason = request.Reason.Trim();
        reg.Status = "CANCELLED";
        reg.CancelReason = reason;
        reg.CancelReviewedBy = actorId;
        _unitOfWork.Repository<ActivityRegistration>().Update(reg);

        if (freesNormalSlot)
        {
            promotedUserId = await TryPromoteNextWaitlistedAsync(activity, cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            actorId,
            "REGISTRATION_REMOVE",
            "ActivityRegistration",
            reg.Id.ToString(),
            beforeData: new { Status = oldStatus, reg.UserId },
            afterData: new { Status = "CANCELLED", Reason = reason },
            cancellationToken: cancellationToken);

        await _realtimePublisher.PublishToUserAsync(
            removedUserId,
            "RegistrationRemoved",
            new { activityId, title = activityTitle, reason },
            cancellationToken);

        if (promotedUserId.HasValue)
        {
            await _realtimePublisher.PublishToUserAsync(
                promotedUserId.Value,
                "WaitlistPromoted",
                new { activityId, title = activityTitle },
                cancellationToken);
        }

        await _realtimePublisher.PublishToActivityAsync(
            activityId,
            "ActivitySlotsUpdated",
            new { activityId },
            cancellationToken);

        await _realtimePublisher.PublishToAllAsync(
            "ActivitySlotsUpdated",
            new { activityId },
            cancellationToken);
    }

    public async Task<PagedResult<RegistrationListItemDto>> GetRegistrationsAsync(
        Guid activityId,
        RegistrationQueryParams query,
        CancellationToken cancellationToken = default)
    {
        var activity = await _registrationRepository.GetActivityWithWhitelistsAsync(activityId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {activityId}.");

        EnsureManageScope(activity);

        var normalized = query with
        {
            Page = query.Page < 1 ? 1 : query.Page,
            PageSize = query.PageSize switch { < 1 => 20, > 100 => 100, _ => query.PageSize }
        };

        return await _registrationRepository.GetRegistrationsPagedAsync(activityId, normalized, cancellationToken);
    }

    public async Task<(byte[] Content, string FileName)> ExportRegistrationsExcelAsync(
        Guid activityId,
        CancellationToken cancellationToken = default)
    {
        var activity = await _registrationRepository.GetActivityWithWhitelistsAsync(activityId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {activityId}.");

        EnsureManageScope(activity);

        var rows = await _registrationRepository.GetAllRegistrationsForExportAsync(activityId, cancellationToken);
        var bytes = _excelExporter.ExportRegistrations(activity.Title, rows);
        var fileName = $"danh-sach-dang-ky-{activityId:N}.xlsx";
        return (bytes, fileName);
    }

    public async Task<IReadOnlyList<ActivityWhitelistRuleDto>> GetWhitelistsAsync(
        Guid activityId,
        CancellationToken cancellationToken = default)
    {
        var activity = await _registrationRepository.GetActivityWithWhitelistsAsync(activityId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {activityId}.");

        return activity.Whitelists.Select(w => new ActivityWhitelistRuleDto(
            w.Id, w.RuleType, w.TargetValue, w.EarlyAccessStartAt, w.IsSeparateQuota, w.SeparateQuotaLimit)).ToList();
    }

    public async Task<IReadOnlyList<ActivityWhitelistRuleDto>> UpdateWhitelistsAsync(
        Guid activityId,
        UpdateWhitelistsRequest request,
        CancellationToken cancellationToken = default)
    {
        var actorId = RequireCurrentUserId();
        var activity = await _registrationRepository.GetActivityWithWhitelistsAsync(activityId, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy hoạt động với mã {activityId}.");

        EnsureManageScope(activity);

        var newRules = new List<ActivityWhitelist>();
        foreach (var rule in request.Whitelists)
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
                throw new BadRequestException("Giới hạn suất riêng phải lớn hơn 0.");
            }

            newRules.Add(new ActivityWhitelist
            {
                ActivityId = activityId,
                RuleType = rule.RuleType.Trim().ToUpperInvariant(),
                TargetValue = rule.TargetValue.Trim(),
                EarlyAccessStartAt = rule.EarlyAccessStartAt?.ToUniversalTime(),
                IsSeparateQuota = rule.IsSeparateQuota,
                SeparateQuotaLimit = rule.IsSeparateQuota ? rule.SeparateQuotaLimit : null
            });
        }

        await _registrationRepository.ReplaceWhitelistsAsync(activityId, newRules, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            actorId,
            "ACTIVITY_WHITELISTS_UPDATE",
            "Activity",
            activityId.ToString(),
            beforeData: null,
            afterData: new { Count = newRules.Count },
            cancellationToken: cancellationToken);

        return newRules.Select(w => new ActivityWhitelistRuleDto(
            w.Id, w.RuleType, w.TargetValue, w.EarlyAccessStartAt, w.IsSeparateQuota, w.SeparateQuotaLimit)).ToList();
    }

    private async Task<Guid?> TryPromoteNextWaitlistedAsync(Activity activity, CancellationToken cancellationToken)
    {
        var queue = await _registrationRepository.GetWaitlistQueueAsync(activity.Id, cancellationToken);
        foreach (var candidate in queue)
        {
            var overlap = await _registrationRepository.FindOverlappingActivityTitleAsync(
                candidate.UserId,
                activity.Id,
                activity.StartTime,
                activity.EndTime,
                cancellationToken);

            if (!string.IsNullOrWhiteSpace(overlap))
            {
                continue;
            }

            candidate.Status = "REGISTERED";
            _unitOfWork.Repository<ActivityRegistration>().Update(candidate);
            return candidate.UserId;
        }

        return null;
    }

    private static void ValidateRegistrationWindow(
        Activity activity,
        IReadOnlyList<ActivityWhitelist> matchingWhitelists,
        DateTimeOffset now)
    {
        if (activity.RegistrationCloseAt.HasValue && now >= activity.RegistrationCloseAt.Value)
        {
            throw new BadRequestException("Đã hết thời gian đăng ký cho hoạt động này.");
        }

        if (activity.RegistrationOpenAt.HasValue && now < activity.RegistrationOpenAt.Value)
        {
            var hasUserEarlyAccess = matchingWhitelists.Any(w =>
                w.EarlyAccessStartAt.HasValue && now >= w.EarlyAccessStartAt.Value);
            if (hasUserEarlyAccess)
            {
                return;
            }

            var anyEarlyAccessOpen = activity.Whitelists.Any(w =>
                w.EarlyAccessStartAt.HasValue && now >= w.EarlyAccessStartAt.Value);
            if (anyEarlyAccessOpen)
            {
                throw new ForbiddenException("Hiện đang trong khung giờ mở đăng ký sớm dành riêng cho danh sách ưu tiên (Whitelist).");
            }

            throw new BadRequestException("Chưa đến thời gian mở đăng ký cho hoạt động này.");
        }
    }

    internal static bool MatchesWhitelistRule(ActivityWhitelist rule, UserRegistrationContext user)
    {
        var target = rule.TargetValue.Trim();
        return rule.RuleType.ToUpperInvariant() switch
        {
            "COHORT" => !string.IsNullOrWhiteSpace(user.CohortCode) &&
                        string.Equals(user.CohortCode, target, StringComparison.OrdinalIgnoreCase),
            "FACULTY" => (user.FacultyId.HasValue && string.Equals(user.FacultyId.Value.ToString(), target, StringComparison.OrdinalIgnoreCase)) ||
                         (!string.IsNullOrWhiteSpace(user.FacultyCode) && string.Equals(user.FacultyCode, target, StringComparison.OrdinalIgnoreCase)),
            "ROLE" => user.Roles.Any(r => string.Equals(r, target, StringComparison.OrdinalIgnoreCase)),
            "USER" => string.Equals(user.UserId.ToString(), target, StringComparison.OrdinalIgnoreCase) ||
                      (!string.IsNullOrWhiteSpace(user.StudentCode) && string.Equals(user.StudentCode, target, StringComparison.OrdinalIgnoreCase)) ||
                      string.Equals(user.Email, target, StringComparison.OrdinalIgnoreCase),
            _ => false
        };
    }

    internal static bool MatchesTargetScope(string? targetScopeJson, UserRegistrationContext user)
    {
        if (string.IsNullOrWhiteSpace(targetScopeJson)) return true;

        try
        {
            using var doc = JsonDocument.Parse(targetScopeJson);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return true;

            if (!root.TryGetProperty("type", out var typeProp) || typeProp.ValueKind != JsonValueKind.String)
            {
                return true;
            }

            var scopeType = typeProp.GetString()?.Trim().ToUpperInvariant();
            if (string.IsNullOrWhiteSpace(scopeType) || scopeType == "SCHOOL")
            {
                return true;
            }

            if (scopeType == "FACULTY" && root.TryGetProperty("facultyIds", out var facArr) && facArr.ValueKind == JsonValueKind.Array)
            {
                var targets = ExtractStringArray(facArr);
                return targets.Count == 0 ||
                       (user.FacultyId.HasValue && targets.Contains(user.FacultyId.Value.ToString())) ||
                       (!string.IsNullOrWhiteSpace(user.FacultyCode) && targets.Contains(user.FacultyCode));
            }

            if (scopeType == "COHORT" && root.TryGetProperty("cohortCodes", out var cohortArr) && cohortArr.ValueKind == JsonValueKind.Array)
            {
                var targets = ExtractStringArray(cohortArr);
                return targets.Count == 0 ||
                       (!string.IsNullOrWhiteSpace(user.CohortCode) && targets.Contains(user.CohortCode));
            }

            if (scopeType == "CLASS" && root.TryGetProperty("classCodes", out var classArr) && classArr.ValueKind == JsonValueKind.Array)
            {
                var targets = ExtractStringArray(classArr);
                return targets.Count == 0 ||
                       (!string.IsNullOrWhiteSpace(user.ClassCode) && targets.Contains(user.ClassCode));
            }

            return true;
        }
        catch
        {
            return true;
        }
    }

    private static HashSet<string> ExtractStringArray(JsonElement arr)
    {
        var set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var el in arr.EnumerateArray())
        {
            if (el.ValueKind == JsonValueKind.String)
            {
                var val = el.GetString()?.Trim();
                if (!string.IsNullOrWhiteSpace(val))
                {
                    set.Add(val);
                }
            }
        }
        return set;
    }

    private Guid RequireCurrentUserId()
        => _currentUser.UserId ?? throw new UnauthorizedException("Người dùng chưa đăng nhập.");

    private void EnsureManageScope(Activity activity)
    {
        if (_currentUser.IsSchoolWideAdmin) return;
        if (activity.FacultyId.HasValue && _currentUser.CanManageFaculty(activity.FacultyId.Value)) return;
        if (!activity.FacultyId.HasValue && _currentUser.UserId.HasValue && activity.CreatedBy == _currentUser.UserId.Value) return;
        throw new ForbiddenException("Bạn không có quyền quản lý danh sách đăng ký của hoạt động ngoài phạm vi Khoa.");
    }
}
