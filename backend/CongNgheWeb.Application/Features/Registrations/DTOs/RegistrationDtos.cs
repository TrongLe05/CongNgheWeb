using CongNgheWeb.Application.Features.Activities.DTOs;

namespace CongNgheWeb.Application.Features.Registrations.DTOs;

public sealed record RegistrationResultDto(
    Guid RegistrationId,
    Guid ActivityId,
    string RegistrationType,
    string Status,
    int? WaitlistPosition,
    DateTimeOffset RegisteredAt);

public sealed record MyRegistrationStatusDto(
    Guid? RegistrationId,
    string? RegistrationType,
    string? Status,
    int? WaitlistPosition,
    string? CancelReason,
    string? CancelReviewerNote,
    DateTimeOffset? RegisteredAt);

public sealed record RegistrationListItemDto(
    Guid Id,
    Guid ActivityId,
    Guid UserId,
    string? StudentCode,
    string FullName,
    string Email,
    string? ClassName,
    string? FacultyName,
    string RegistrationType,
    string Status,
    string? CancelReason,
    IReadOnlyList<string> CancelEvidenceUrls,
    string? CancelReviewerNote,
    DateTimeOffset RegisteredAt);

public sealed record RegistrationQueryParams(
    string? Status = null,
    string? RegistrationType = null,
    string? Search = null,
    string? SortBy = null,
    string? SortOrder = null,
    int Page = 1,
    int PageSize = 20);

public sealed record CancelRequestDto(
    string Reason,
    IReadOnlyList<string>? EvidenceUrls = null);

public sealed record CancelReviewRequest(
    bool Approved,
    string? ReviewerNote = null);

public sealed record RemoveRegistrationRequest(string Reason);

public sealed record UpdateWhitelistsRequest(
    IReadOnlyList<ActivityWhitelistInput> Whitelists);

public sealed record UserRegistrationContext(
    Guid UserId,
    string? StudentCode,
    string Email,
    Guid? FacultyId,
    string? FacultyCode,
    Guid? ClassId,
    string? ClassCode,
    Guid? CohortId,
    string? CohortCode,
    IReadOnlySet<string> Roles);
