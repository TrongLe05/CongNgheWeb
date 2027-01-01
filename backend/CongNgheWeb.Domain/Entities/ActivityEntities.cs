using CongNgheWeb.Domain.Common;

namespace CongNgheWeb.Domain.Entities;

public class Activity : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? CoverImageUrl { get; set; }
    public Guid? FacultyId { get; set; }
    public string? OrganizerUnitName { get; set; }
    public Guid SemesterId { get; set; }
    public Guid CategoryId { get; set; }
    public string LocationName { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public int GeofenceRadiusMeters { get; set; } = 100;
    public DateTimeOffset StartTime { get; set; }
    public DateTimeOffset EndTime { get; set; }
    public DateTimeOffset? RegistrationOpenAt { get; set; }
    public DateTimeOffset? RegistrationCloseAt { get; set; }
    public int MaxParticipants { get; set; }
    public decimal SocialWorkDays { get; set; }
    public bool IsMandatory { get; set; }
    public string? TargetScope { get; set; } // JSONB
    public string Status { get; set; } = "DRAFT"; // DRAFT | PENDING | REJECTED | UPCOMING | REGISTRATION_OPEN | REGISTRATION_CLOSED | IN_PROGRESS | ENDED | CANCELLED
    public string? RejectionReason { get; set; }
    public string? CancellationReason { get; set; }
    public bool IsArchived { get; set; }
    public DateTimeOffset? ArchivedAt { get; set; }
    public Guid CreatedBy { get; set; }
    public Guid? ApprovedBy { get; set; }
    public DateTimeOffset? ApprovedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public Faculty? Faculty { get; set; }
    public Semester Semester { get; set; } = null!;
    public ActivityCategory Category { get; set; } = null!;
    public User Creator { get; set; } = null!;
    public User? Approver { get; set; }
    public ICollection<ActivityWhitelist> Whitelists { get; set; } = [];
    public ICollection<ActivityRegistration> Registrations { get; set; } = [];
    public ICollection<AttendanceSession> AttendanceSessions { get; set; } = [];
    public ICollection<AttendanceRecord> AttendanceRecords { get; set; } = [];
    public ICollection<AttendanceAppeal> AttendanceAppeals { get; set; } = [];
    public ICollection<SocialWorkLedger> SocialWorkLedgers { get; set; } = [];
}

public class ActivityWhitelist : BaseEntity
{
    public Guid ActivityId { get; set; }
    public string RuleType { get; set; } = string.Empty; // COHORT | FACULTY | ROLE | USER
    public string TargetValue { get; set; } = string.Empty;
    public DateTimeOffset? EarlyAccessStartAt { get; set; }
    public bool IsSeparateQuota { get; set; }
    public int? SeparateQuotaLimit { get; set; }

    public Activity Activity { get; set; } = null!;
}

public class ActivityRegistration : BaseEntity
{
    public Guid ActivityId { get; set; }
    public Guid UserId { get; set; }
    public string RegistrationType { get; set; } = "NORMAL"; // NORMAL | MANDATORY | WHITELIST_SEPARATE
    public string Status { get; set; } = "REGISTERED"; // REGISTERED | WAITLISTED | CANCEL_PENDING | CANCELLED | EXCUSED | COMPLETED | ABSENT
    public string? CancelReason { get; set; }
    public string? CancelEvidenceUrls { get; set; } // JSONB
    public string? CancelReviewerNote { get; set; }
    public Guid? CancelReviewedBy { get; set; }
    public DateTimeOffset RegisteredAt { get; set; } = DateTimeOffset.UtcNow;

    public Activity Activity { get; set; } = null!;
    public User User { get; set; } = null!;
    public User? CancelReviewer { get; set; }
}
