using CongNgheWeb.Domain.Common;

namespace CongNgheWeb.Domain.Entities;

public class AttendanceSession : BaseEntity
{
    public Guid ActivityId { get; set; }
    public string SessionType { get; set; } = "MAIN_ATTENDANCE"; // MAIN_ATTENDANCE | AUTO_FALLBACK | MANUAL | QR
    public DateTimeOffset OpenedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ExpiresAt { get; set; }
    public DateTimeOffset? ClosedAt { get; set; }
    public bool RequiresOrganizerApproval { get; set; }
    public Guid? TriggeredBy { get; set; }
    public string? QrToken { get; set; }

    public Activity Activity { get; set; } = null!;
    public User? TriggeredByUser { get; set; }
    public ICollection<AttendanceRecord> Records { get; set; } = [];
}

public class AttendanceRecord : BaseEntity
{
    public Guid SessionId { get; set; }
    public Guid ActivityId { get; set; }
    public Guid UserId { get; set; }
    public string Method { get; set; } = "GPS_BUTTON"; // GPS_BUTTON | AUTO_FALLBACK | MANUAL | QR | EVIDENCE
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public double? DistanceToVenueM { get; set; }
    public double? DistanceToClusterM { get; set; }
    public string Status { get; set; } = "VALID"; // VALID | ANOMALY_PENDING | PENDING_APPROVAL | APPROVED | REJECTED
    public string? AnomalyReason { get; set; }
    public string? ReviewerNote { get; set; }
    public DateTimeOffset CheckedAt { get; set; } = DateTimeOffset.UtcNow;
    public Guid? ReviewedBy { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }

    public AttendanceSession Session { get; set; } = null!;
    public Activity Activity { get; set; } = null!;
    public User User { get; set; } = null!;
    public User? Reviewer { get; set; }
    public ICollection<AttendanceAppeal> Appeals { get; set; } = [];
}

public class AttendanceAppeal : BaseEntity
{
    public Guid? AttendanceRecordId { get; set; }
    public Guid ActivityId { get; set; }
    public Guid UserId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? EvidenceUrls { get; set; } // JSONB
    public string Status { get; set; } = "PENDING"; // PENDING | APPROVED | REJECTED
    public string? ReviewerNote { get; set; }
    public Guid? ReviewedBy { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public AttendanceRecord? AttendanceRecord { get; set; }
    public Activity Activity { get; set; } = null!;
    public User User { get; set; } = null!;
    public User? Reviewer { get; set; }
}

public class SocialWorkLedger : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid ActivityId { get; set; }
    public decimal DaysAwarded { get; set; }
    public string EntryType { get; set; } = "ACTIVITY_COMPLETED"; // ACTIVITY_COMPLETED | APPEAL_APPROVED | ABSENT_WARNING
    public bool IsRevoked { get; set; }
    public string? Note { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public User User { get; set; } = null!;
    public Activity Activity { get; set; } = null!;
}
