using CongNgheWeb.Application.Common.Interfaces;

namespace CongNgheWeb.Application.Features.Activities.Services;

public sealed class ActivityLifecycleProcessor : IActivityLifecycleProcessor
{
    private static readonly HashSet<string> ManagedStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "UPCOMING",
        "REGISTRATION_OPEN",
        "REGISTRATION_CLOSED",
        "IN_PROGRESS",
        "ENDED"
    };

    private readonly IActivityRepository _activityRepository;
    private readonly IUnitOfWork _unitOfWork;

    public ActivityLifecycleProcessor(IActivityRepository activityRepository, IUnitOfWork unitOfWork)
    {
        _activityRepository = activityRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ActivityLifecycleRunResult> ProcessAsync(
        DateTimeOffset utcNow,
        int archiveAfterDays = 30,
        CancellationToken cancellationToken = default)
    {
        var effectiveArchiveDays = archiveAfterDays <= 0 ? 30 : archiveAfterDays;
        var activities = await _activityRepository.GetActivitiesForLifecycleAsync(cancellationToken);

        var transitions = 0;
        var archived = 0;

        foreach (var activity in activities)
        {
            if (activity.IsArchived || !ManagedStatuses.Contains(activity.Status))
            {
                continue;
            }

            var targetStatus = ActivityService.DeterminePublishedStatus(
                activity.RegistrationOpenAt,
                activity.RegistrationCloseAt,
                activity.StartTime,
                activity.EndTime,
                utcNow);

            if (!string.Equals(activity.Status, targetStatus, StringComparison.OrdinalIgnoreCase))
            {
                activity.Status = targetStatus;
                transitions++;
            }

            if (string.Equals(activity.Status, "ENDED", StringComparison.OrdinalIgnoreCase) &&
                !activity.IsArchived &&
                activity.EndTime.AddDays(effectiveArchiveDays) <= utcNow)
            {
                activity.IsArchived = true;
                activity.ArchivedAt = utcNow;
                archived++;
            }
        }

        if (transitions > 0 || archived > 0)
        {
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return new ActivityLifecycleRunResult(transitions, archived);
    }
}
