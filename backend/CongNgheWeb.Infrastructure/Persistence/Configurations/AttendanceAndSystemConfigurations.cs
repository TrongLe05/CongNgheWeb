using CongNgheWeb.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CongNgheWeb.Infrastructure.Persistence.Configurations;

public sealed class AttendanceSessionConfiguration : IEntityTypeConfiguration<AttendanceSession>
{
    public void Configure(EntityTypeBuilder<AttendanceSession> builder)
    {
        builder.ToTable("attendance_sessions");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ActivityId).HasColumnName("activity_id").IsRequired();
        builder.Property(x => x.SessionType).HasColumnName("session_type").HasMaxLength(40).IsRequired();
        builder.Property(x => x.OpenedAt).HasColumnName("opened_at").IsRequired();
        builder.Property(x => x.ExpiresAt).HasColumnName("expires_at");
        builder.Property(x => x.ClosedAt).HasColumnName("closed_at");
        builder.Property(x => x.RequiresOrganizerApproval).HasColumnName("requires_organizer_approval").HasDefaultValue(false);
        builder.Property(x => x.TriggeredBy).HasColumnName("triggered_by");
        builder.Property(x => x.QrToken).HasColumnName("qr_token").HasMaxLength(255);

        builder.HasIndex(x => x.ActivityId);

        builder.HasOne(x => x.Activity)
            .WithMany(a => a.AttendanceSessions)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.TriggeredByUser)
            .WithMany()
            .HasForeignKey(x => x.TriggeredBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public sealed class AttendanceRecordConfiguration : IEntityTypeConfiguration<AttendanceRecord>
{
    public void Configure(EntityTypeBuilder<AttendanceRecord> builder)
    {
        builder.ToTable("attendance_records");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.SessionId).HasColumnName("session_id").IsRequired();
        builder.Property(x => x.ActivityId).HasColumnName("activity_id").IsRequired();
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.Method).HasColumnName("method").HasMaxLength(40).IsRequired();
        builder.Property(x => x.Latitude).HasColumnName("latitude");
        builder.Property(x => x.Longitude).HasColumnName("longitude");
        builder.Property(x => x.DistanceToVenueM).HasColumnName("distance_to_venue_m");
        builder.Property(x => x.DistanceToClusterM).HasColumnName("distance_to_cluster_m");
        builder.Property(x => x.Status).HasColumnName("status").HasMaxLength(40).IsRequired();
        builder.Property(x => x.AnomalyReason).HasColumnName("anomaly_reason").HasMaxLength(500);
        builder.Property(x => x.ReviewerNote).HasColumnName("reviewer_note").HasMaxLength(1000);
        builder.Property(x => x.CheckedAt).HasColumnName("checked_at").IsRequired();
        builder.Property(x => x.ReviewedBy).HasColumnName("reviewed_by");
        builder.Property(x => x.ReviewedAt).HasColumnName("reviewed_at");

        builder.HasIndex(x => new { x.SessionId, x.UserId }).IsUnique();
        builder.HasIndex(x => new { x.ActivityId, x.Status });

        builder.HasOne(x => x.Session)
            .WithMany(s => s.Records)
            .HasForeignKey(x => x.SessionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Activity)
            .WithMany(a => a.AttendanceRecords)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.User)
            .WithMany(u => u.AttendanceRecords)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Reviewer)
            .WithMany()
            .HasForeignKey(x => x.ReviewedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public sealed class AttendanceAppealConfiguration : IEntityTypeConfiguration<AttendanceAppeal>
{
    public void Configure(EntityTypeBuilder<AttendanceAppeal> builder)
    {
        builder.ToTable("attendance_appeals");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.AttendanceRecordId).HasColumnName("attendance_record_id");
        builder.Property(x => x.ActivityId).HasColumnName("activity_id").IsRequired();
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.Reason).HasColumnName("reason").HasMaxLength(2000).IsRequired();
        builder.Property(x => x.EvidenceUrls).HasColumnName("evidence_urls").HasColumnType("jsonb");
        builder.Property(x => x.Status).HasColumnName("status").HasMaxLength(30).IsRequired();
        builder.Property(x => x.ReviewerNote).HasColumnName("reviewer_note").HasMaxLength(1000);
        builder.Property(x => x.ReviewedBy).HasColumnName("reviewed_by");
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasIndex(x => new { x.ActivityId, x.Status });

        builder.HasOne(x => x.AttendanceRecord)
            .WithMany(r => r.Appeals)
            .HasForeignKey(x => x.AttendanceRecordId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(x => x.Activity)
            .WithMany(a => a.AttendanceAppeals)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Reviewer)
            .WithMany()
            .HasForeignKey(x => x.ReviewedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public sealed class SocialWorkLedgerConfiguration : IEntityTypeConfiguration<SocialWorkLedger>
{
    public void Configure(EntityTypeBuilder<SocialWorkLedger> builder)
    {
        builder.ToTable("social_work_ledger");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.ActivityId).HasColumnName("activity_id").IsRequired();
        builder.Property(x => x.DaysAwarded).HasColumnName("days_awarded").HasColumnType("numeric(4,1)").IsRequired();
        builder.Property(x => x.EntryType).HasColumnName("entry_type").HasMaxLength(40).IsRequired();
        builder.Property(x => x.IsRevoked).HasColumnName("is_revoked").HasDefaultValue(false);
        builder.Property(x => x.Note).HasColumnName("note").HasMaxLength(1000);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasIndex(x => new { x.UserId, x.ActivityId })
            .IsUnique()
            .HasFilter("entry_type IN ('ACTIVITY_COMPLETED', 'APPEAL_APPROVED')");

        builder.HasOne(x => x.User)
            .WithMany(u => u.SocialWorkLedgers)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Activity)
            .WithMany(a => a.SocialWorkLedgers)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        builder.ToTable("notifications");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.Type).HasColumnName("type").HasMaxLength(60).IsRequired();
        builder.Property(x => x.Title).HasColumnName("title").HasMaxLength(300).IsRequired();
        builder.Property(x => x.Content).HasColumnName("content").HasMaxLength(2000).IsRequired();
        builder.Property(x => x.ReferenceId).HasColumnName("reference_id");
        builder.Property(x => x.IsRead).HasColumnName("is_read").HasDefaultValue(false);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasIndex(x => new { x.UserId, x.IsRead, x.CreatedAt });

        builder.HasOne(x => x.User)
            .WithMany(u => u.Notifications)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class AuditLogConfiguration : IEntityTypeConfiguration<AuditLog>
{
    public void Configure(EntityTypeBuilder<AuditLog> builder)
    {
        builder.ToTable("audit_logs");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ActorId).HasColumnName("actor_id");
        builder.Property(x => x.Action).HasColumnName("action").HasMaxLength(100).IsRequired();
        builder.Property(x => x.EntityName).HasColumnName("entity_name").HasMaxLength(100).IsRequired();
        builder.Property(x => x.EntityId).HasColumnName("entity_id").HasMaxLength(100);
        builder.Property(x => x.BeforeData).HasColumnName("before_data").HasColumnType("jsonb");
        builder.Property(x => x.AfterData).HasColumnName("after_data").HasColumnType("jsonb");
        builder.Property(x => x.IpAddress).HasColumnName("ip_address").HasMaxLength(64);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasIndex(x => x.CreatedAt);
        builder.HasIndex(x => new { x.EntityName, x.EntityId });

        builder.HasOne(x => x.Actor)
            .WithMany()
            .HasForeignKey(x => x.ActorId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
