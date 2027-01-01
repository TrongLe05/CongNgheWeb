using CongNgheWeb.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CongNgheWeb.Infrastructure.Persistence.Configurations;

public sealed class ActivityConfiguration : IEntityTypeConfiguration<Activity>
{
    public void Configure(EntityTypeBuilder<Activity> builder)
    {
        builder.ToTable("activities");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Title).HasColumnName("title").HasMaxLength(300).IsRequired();
        builder.Property(x => x.Description).HasColumnName("description");
        builder.Property(x => x.CoverImageUrl).HasColumnName("cover_image_url").HasMaxLength(500);
        builder.Property(x => x.FacultyId).HasColumnName("faculty_id");
        builder.Property(x => x.OrganizerUnitName).HasColumnName("organizer_unit_name").HasMaxLength(200);
        builder.Property(x => x.SemesterId).HasColumnName("semester_id").IsRequired();
        builder.Property(x => x.CategoryId).HasColumnName("category_id").IsRequired();
        builder.Property(x => x.LocationName).HasColumnName("location_name").HasMaxLength(300).IsRequired();
        builder.Property(x => x.Latitude).HasColumnName("latitude").IsRequired();
        builder.Property(x => x.Longitude).HasColumnName("longitude").IsRequired();
        builder.Property(x => x.GeofenceRadiusMeters).HasColumnName("geofence_radius_meters").HasDefaultValue(100);
        builder.Property(x => x.StartTime).HasColumnName("start_time").IsRequired();
        builder.Property(x => x.EndTime).HasColumnName("end_time").IsRequired();
        builder.Property(x => x.RegistrationOpenAt).HasColumnName("registration_open_at");
        builder.Property(x => x.RegistrationCloseAt).HasColumnName("registration_close_at");
        builder.Property(x => x.MaxParticipants).HasColumnName("max_participants").IsRequired();
        builder.Property(x => x.SocialWorkDays).HasColumnName("social_work_days").HasColumnType("numeric(4,1)").IsRequired();
        builder.Property(x => x.IsMandatory).HasColumnName("is_mandatory").HasDefaultValue(false);
        builder.Property(x => x.TargetScope).HasColumnName("target_scope").HasColumnType("jsonb");
        builder.Property(x => x.Status).HasColumnName("status").HasMaxLength(40).IsRequired();
        builder.Property(x => x.RejectionReason).HasColumnName("rejection_reason").HasMaxLength(1000);
        builder.Property(x => x.CancellationReason).HasColumnName("cancellation_reason").HasMaxLength(1000);
        builder.Property(x => x.IsArchived).HasColumnName("is_archived").HasDefaultValue(false);
        builder.Property(x => x.ArchivedAt).HasColumnName("archived_at");
        builder.Property(x => x.CreatedBy).HasColumnName("created_by").IsRequired();
        builder.Property(x => x.ApprovedBy).HasColumnName("approved_by");
        builder.Property(x => x.ApprovedAt).HasColumnName("approved_at");
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasIndex(x => new { x.Status, x.IsArchived });
        builder.HasIndex(x => x.StartTime);

        builder.HasOne(x => x.Faculty)
            .WithMany(f => f.Activities)
            .HasForeignKey(x => x.FacultyId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(x => x.Semester)
            .WithMany(s => s.Activities)
            .HasForeignKey(x => x.SemesterId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Category)
            .WithMany(c => c.Activities)
            .HasForeignKey(x => x.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Creator)
            .WithMany()
            .HasForeignKey(x => x.CreatedBy)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Approver)
            .WithMany()
            .HasForeignKey(x => x.ApprovedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public sealed class ActivityWhitelistConfiguration : IEntityTypeConfiguration<ActivityWhitelist>
{
    public void Configure(EntityTypeBuilder<ActivityWhitelist> builder)
    {
        builder.ToTable("activity_whitelists");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ActivityId).HasColumnName("activity_id").IsRequired();
        builder.Property(x => x.RuleType).HasColumnName("rule_type").HasMaxLength(30).IsRequired();
        builder.Property(x => x.TargetValue).HasColumnName("target_value").HasMaxLength(150).IsRequired();
        builder.Property(x => x.EarlyAccessStartAt).HasColumnName("early_access_start_at");
        builder.Property(x => x.IsSeparateQuota).HasColumnName("is_separate_quota").HasDefaultValue(false);
        builder.Property(x => x.SeparateQuotaLimit).HasColumnName("separate_quota_limit");

        builder.HasIndex(x => x.ActivityId);

        builder.HasOne(x => x.Activity)
            .WithMany(a => a.Whitelists)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class ActivityRegistrationConfiguration : IEntityTypeConfiguration<ActivityRegistration>
{
    public void Configure(EntityTypeBuilder<ActivityRegistration> builder)
    {
        builder.ToTable("activity_registrations");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ActivityId).HasColumnName("activity_id").IsRequired();
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.RegistrationType).HasColumnName("registration_type").HasMaxLength(40).IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasMaxLength(40).IsRequired();
        builder.Property(x => x.CancelReason).HasColumnName("cancel_reason").HasMaxLength(1000);
        builder.Property(x => x.CancelEvidenceUrls).HasColumnName("cancel_evidence_urls").HasColumnType("jsonb");
        builder.Property(x => x.CancelReviewerNote).HasColumnName("cancel_reviewer_note").HasMaxLength(1000);
        builder.Property(x => x.CancelReviewedBy).HasColumnName("cancel_reviewed_by");
        builder.Property(x => x.RegisteredAt).HasColumnName("registered_at").IsRequired();

        builder.HasIndex(x => new { x.ActivityId, x.UserId }).IsUnique();
        builder.HasIndex(x => new { x.ActivityId, x.Status });

        builder.HasOne(x => x.Activity)
            .WithMany(a => a.Registrations)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.User)
            .WithMany(u => u.Registrations)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.CancelReviewer)
            .WithMany()
            .HasForeignKey(x => x.CancelReviewedBy)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
