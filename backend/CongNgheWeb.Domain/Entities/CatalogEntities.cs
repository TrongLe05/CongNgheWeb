using CongNgheWeb.Domain.Common;

namespace CongNgheWeb.Domain.Entities;

public class Faculty : BaseEntity
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;

    public ICollection<ClassRoom> Classes { get; set; } = [];
    public ICollection<User> Users { get; set; } = [];
    public ICollection<Activity> Activities { get; set; } = [];
}

public class Cohort : BaseEntity
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int AdmissionYear { get; set; }

    public ICollection<ClassRoom> Classes { get; set; } = [];
    public ICollection<User> Users { get; set; } = [];
}

public class ClassRoom : BaseEntity
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid FacultyId { get; set; }
    public Guid CohortId { get; set; }

    public Faculty Faculty { get; set; } = null!;
    public Cohort Cohort { get; set; } = null!;
    public ICollection<User> Users { get; set; } = [];
}

public class Semester : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string AcademicYear { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public bool IsCurrent { get; set; }

    public ICollection<Activity> Activities { get; set; } = [];
}

public class ActivityCategory : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }

    public ICollection<Activity> Activities { get; set; } = [];
}
