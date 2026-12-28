namespace CongNgheWeb.Application.Features.Activities.Services;

public sealed record ActivityLifecycleRunResult(int StatusTransitions, int ArchivedCount);

public interface IActivityLifecycleProcessor
{
    Task<ActivityLifecycleRunResult> ProcessAsync(
        DateTimeOffset utcNow,
        int archiveAfterDays = 30,
        CancellationToken cancellationToken = default);
}
