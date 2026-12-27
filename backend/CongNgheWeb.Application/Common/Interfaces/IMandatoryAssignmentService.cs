namespace CongNgheWeb.Application.Common.Interfaces;

public interface IMandatoryAssignmentService
{
    Task AssignForActivityAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task AssignForNewStudentsAsync(IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken = default);
}
