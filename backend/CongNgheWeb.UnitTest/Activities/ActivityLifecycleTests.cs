using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Activities.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Activities;

public sealed class ActivityLifecycleTests
{
    private readonly Mock<IActivityRepository> _activityRepo = new();
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly ActivityLifecycleProcessor _sut;

    public ActivityLifecycleTests()
    {
        _uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);
        _sut = new ActivityLifecycleProcessor(_activityRepo.Object, _uow.Object);
    }

    [Fact]
    public async Task ProcessAsync_TransitionsStatusesAccordingToUtcClock()
    {
        var now = new DateTimeOffset(2026, 12, 27, 12, 0, 0, TimeSpan.Zero);

        var toOpen = new Activity
        {
            Id = Guid.NewGuid(),
            Status = "UPCOMING",
            RegistrationOpenAt = now.AddMinutes(-5),
            RegistrationCloseAt = now.AddDays(2),
            StartTime = now.AddDays(3),
            EndTime = now.AddDays(3).AddHours(4)
        };

        var toClosed = new Activity
        {
            Id = Guid.NewGuid(),
            Status = "REGISTRATION_OPEN",
            RegistrationOpenAt = now.AddDays(-5),
            RegistrationCloseAt = now.AddMinutes(-1),
            StartTime = now.AddDays(1),
            EndTime = now.AddDays(1).AddHours(4)
        };

        var toInProgress = new Activity
        {
            Id = Guid.NewGuid(),
            Status = "REGISTRATION_CLOSED",
            RegistrationOpenAt = now.AddDays(-5),
            RegistrationCloseAt = now.AddDays(-1),
            StartTime = now.AddMinutes(-10),
            EndTime = now.AddHours(2)
        };

        var toEnded = new Activity
        {
            Id = Guid.NewGuid(),
            Status = "IN_PROGRESS",
            RegistrationOpenAt = now.AddDays(-5),
            RegistrationCloseAt = now.AddDays(-1),
            StartTime = now.AddHours(-4),
            EndTime = now.AddMinutes(-1)
        };

        _activityRepo.Setup(x => x.GetActivitiesForLifecycleAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync([toOpen, toClosed, toInProgress, toEnded]);

        var result = await _sut.ProcessAsync(now, archiveAfterDays: 30);

        Assert.Equal("REGISTRATION_OPEN", toOpen.Status);
        Assert.Equal("REGISTRATION_CLOSED", toClosed.Status);
        Assert.Equal("IN_PROGRESS", toInProgress.Status);
        Assert.Equal("ENDED", toEnded.Status);
        Assert.Equal(4, result.StatusTransitions);
        Assert.Equal(0, result.ArchivedCount);
        _uow.Verify(x => x.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task ProcessAsync_AutoArchivesEndedActivitiesPast30DaysOnly()
    {
        var now = new DateTimeOffset(2026, 12, 27, 12, 0, 0, TimeSpan.Zero);

        var oldEnded = new Activity
        {
            Id = Guid.NewGuid(),
            Status = "ENDED",
            StartTime = now.AddDays(-32),
            EndTime = now.AddDays(-31),
            IsArchived = false
        };

        var recentEnded = new Activity
        {
            Id = Guid.NewGuid(),
            Status = "ENDED",
            StartTime = now.AddDays(-11),
            EndTime = now.AddDays(-10),
            IsArchived = false
        };

        _activityRepo.Setup(x => x.GetActivitiesForLifecycleAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync([oldEnded, recentEnded]);

        var result = await _sut.ProcessAsync(now, archiveAfterDays: 30);

        Assert.True(oldEnded.IsArchived);
        Assert.Equal(now, oldEnded.ArchivedAt);
        Assert.False(recentEnded.IsArchived);
        Assert.Null(recentEnded.ArchivedAt);
        Assert.Equal(0, result.StatusTransitions);
        Assert.Equal(1, result.ArchivedCount);
    }

    [Fact]
    public async Task ProcessAsync_DoesNotTouchDraftPendingRejectedOrCancelled()
    {
        var now = new DateTimeOffset(2026, 12, 27, 12, 0, 0, TimeSpan.Zero);
        var draft = new Activity { Id = Guid.NewGuid(), Status = "DRAFT", StartTime = now.AddDays(-40), EndTime = now.AddDays(-39) };
        var pending = new Activity { Id = Guid.NewGuid(), Status = "PENDING", StartTime = now.AddDays(-40), EndTime = now.AddDays(-39) };
        var rejected = new Activity { Id = Guid.NewGuid(), Status = "REJECTED", StartTime = now.AddDays(-40), EndTime = now.AddDays(-39) };
        var cancelled = new Activity { Id = Guid.NewGuid(), Status = "CANCELLED", StartTime = now.AddDays(-40), EndTime = now.AddDays(-39) };

        _activityRepo.Setup(x => x.GetActivitiesForLifecycleAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync([draft, pending, rejected, cancelled]);

        var result = await _sut.ProcessAsync(now, archiveAfterDays: 30);

        Assert.Equal("DRAFT", draft.Status);
        Assert.Equal("PENDING", pending.Status);
        Assert.Equal("REJECTED", rejected.Status);
        Assert.Equal("CANCELLED", cancelled.Status);
        Assert.False(draft.IsArchived);
        Assert.Equal(0, result.StatusTransitions);
        Assert.Equal(0, result.ArchivedCount);
        _uow.Verify(x => x.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }
}
