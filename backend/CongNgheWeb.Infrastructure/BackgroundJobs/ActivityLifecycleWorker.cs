using CongNgheWeb.Application.Features.Activities.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace CongNgheWeb.Infrastructure.BackgroundJobs;

public sealed class ActivityLifecycleWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<ActivityLifecycleWorker> _logger;
    private readonly TimeSpan _interval;

    public ActivityLifecycleWorker(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<ActivityLifecycleWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _logger = logger;
        var pollingSeconds = _configuration.GetValue<int?>("ActivityLifecycle:PollingIntervalSeconds") ?? 60;
        _interval = TimeSpan.FromSeconds(Math.Clamp(pollingSeconds, 10, 3600));
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(_interval);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var archiveDays = _configuration.GetValue<int?>("ActivityLifecycle:ArchiveAfterDays")
                    ?? _configuration.GetValue<int?>("ActivityArchiveDays")
                    ?? 30;
                using var scope = _scopeFactory.CreateScope();
                var processor = scope.ServiceProvider.GetRequiredService<IActivityLifecycleProcessor>();
                var result = await processor.ProcessAsync(DateTimeOffset.UtcNow, archiveDays, stoppingToken);

                if (result.StatusTransitions > 0 || result.ArchivedCount > 0)
                {
                    _logger.LogInformation(
                        "ActivityLifecycleWorker processed {Transitions} transitions and {Archived} archives.",
                        result.StatusTransitions,
                        result.ArchivedCount);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "ActivityLifecycleWorker encountered an error during lifecycle processing.");
            }

            try
            {
                await timer.WaitForNextTickAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }
    }
}
