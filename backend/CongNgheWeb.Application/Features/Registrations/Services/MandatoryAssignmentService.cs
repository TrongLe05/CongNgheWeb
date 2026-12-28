using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Registrations.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Features.Registrations.Services;

public sealed class MandatoryAssignmentService : IMandatoryAssignmentService
{
    private readonly IRegistrationRepository _registrationRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IRealtimePublisher _realtimePublisher;
    private readonly TimeProvider _timeProvider;

    public MandatoryAssignmentService(
        IRegistrationRepository registrationRepository,
        IUnitOfWork unitOfWork,
        IRealtimePublisher realtimePublisher,
        TimeProvider? timeProvider = null)
    {
        _registrationRepository = registrationRepository;
        _unitOfWork = unitOfWork;
        _realtimePublisher = realtimePublisher;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public async Task AssignForActivityAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        var activity = await _registrationRepository.GetActivityWithWhitelistsAsync(activityId, cancellationToken);
        if (activity is null || !activity.IsMandatory)
        {
            return;
        }

        var students = await _registrationRepository.GetActiveStudentsAsync(cancellationToken);
        var now = _timeProvider.GetUtcNow();
        var notifications = new List<(Guid UserId, string EventName, object Payload)>();
        var changed = false;

        foreach (var student in students)
        {
            if (!RegistrationService.MatchesTargetScope(activity.TargetScope, student))
            {
                continue;
            }

            var assigned = await AssignSingleStudentAsync(activity, student, now, notifications, cancellationToken);
            if (assigned)
            {
                changed = true;
            }
        }

        if (changed)
        {
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        foreach (var (userId, eventName, payload) in notifications)
        {
            await _realtimePublisher.PublishToUserAsync(userId, eventName, payload, cancellationToken);
        }
    }

    public async Task AssignForNewStudentsAsync(IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default)
    {
        if (userIds.Count == 0)
        {
            return;
        }

        var now = _timeProvider.GetUtcNow();
        var mandatoryActivities = await _registrationRepository.GetUpcomingMandatoryActivitiesAsync(now, cancellationToken);
        if (mandatoryActivities.Count == 0)
        {
            return;
        }

        var notifications = new List<(Guid UserId, string EventName, object Payload)>();
        var changed = false;

        foreach (var userId in userIds)
        {
            var student = await _registrationRepository.GetUserContextAsync(userId, cancellationToken);
            if (student is null)
            {
                continue;
            }

            foreach (var activity in mandatoryActivities)
            {
                if (!RegistrationService.MatchesTargetScope(activity.TargetScope, student))
                {
                    continue;
                }

                var assigned = await AssignSingleStudentAsync(activity, student, now, notifications, cancellationToken);
                if (assigned)
                {
                    changed = true;
                }
            }
        }

        if (changed)
        {
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        foreach (var (userId, eventName, payload) in notifications)
        {
            await _realtimePublisher.PublishToUserAsync(userId, eventName, payload, cancellationToken);
        }
    }

    private async Task<bool> AssignSingleStudentAsync(
        Activity activity,
        UserRegistrationContext student,
        DateTimeOffset now,
        List<(Guid UserId, string EventName, object Payload)> notifications,
        CancellationToken cancellationToken)
    {
        var existing = await _registrationRepository.GetRegistrationAsync(activity.Id, student.UserId, cancellationToken);
        if (existing is not null && !string.Equals(existing.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        // Auto-cancel overlapping non-mandatory registrations
        var overlapping = await _registrationRepository.GetOverlappingNonMandatoryRegistrationsAsync(
            student.UserId,
            activity.Id,
            activity.StartTime,
            activity.EndTime,
            cancellationToken);

        foreach (var conflictReg in overlapping)
        {
            conflictReg.Status = "CANCELLED";
            conflictReg.CancelReason = $"Tự động hủy do trùng khung giờ với hoạt động bắt buộc: {activity.Title}";
            _unitOfWork.Repository<ActivityRegistration>().Update(conflictReg);

            notifications.Add((
                student.UserId,
                "MandatoryConflictCancelled",
                new
                {
                    cancelledActivityId = conflictReg.ActivityId,
                    cancelledActivityTitle = conflictReg.Activity?.Title,
                    mandatoryActivityId = activity.Id,
                    mandatoryActivityTitle = activity.Title
                }));
        }

        if (existing is not null)
        {
            existing.RegistrationType = "MANDATORY";
            existing.Status = "REGISTERED";
            existing.RegisteredAt = now;
            existing.CancelReason = null;
            existing.CancelEvidenceUrls = null;
            existing.CancelReviewerNote = null;
            existing.CancelReviewedBy = null;
            _unitOfWork.Repository<ActivityRegistration>().Update(existing);
        }
        else
        {
            await _unitOfWork.Repository<ActivityRegistration>().AddAsync(new ActivityRegistration
            {
                ActivityId = activity.Id,
                UserId = student.UserId,
                RegistrationType = "MANDATORY",
                Status = "REGISTERED",
                RegisteredAt = now
            }, cancellationToken);
        }

        notifications.Add((
            student.UserId,
            "MandatoryActivityAssigned",
            new
            {
                activityId = activity.Id,
                title = activity.Title,
                startTime = activity.StartTime,
                endTime = activity.EndTime
            }));

        return true;
    }
}
