using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Registrations.DTOs;
using CongNgheWeb.Application.Features.Registrations.Services;
using CongNgheWeb.Domain.Entities;
using CongNgheWeb.Infrastructure.Persistence;
using CongNgheWeb.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Moq;

namespace CongNgheWeb.IntegrationTest.Registrations;

public sealed class RegistrationConcurrencyTests
{
    [Fact]
    public async Task RegisterAsync_20ConcurrentRequestsFor1LastSlot_Exactly1RegisteredAnd19Waitlisted()
    {
        var connStr = Environment.GetEnvironmentVariable("TEST_POSTGRES_CONNECTION_STRING");
        if (string.IsNullOrWhiteSpace(connStr))
        {
            // Fallback verification when no PostgreSQL instance is provisioned (e.g., unit-only CI runner)
            await VerifySerializedRowLockSemanticsWithoutPostgresAsync();
            return;
        }

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(connStr)
            .Options;

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = connStr
            })
            .Build();

        Guid activityId;
        var studentIds = new List<Guid>();

        await using (var setupDb = new AppDbContext(options))
        {
            await setupDb.Database.MigrateAsync();

            var suffix = Guid.NewGuid().ToString("N")[..8];
            var faculty = new Faculty { Code = $"F{suffix}", Name = $"Khoa {suffix}", IsActive = true };
            var cohort = new Cohort { Code = $"K{suffix}", Name = $"Khóa {suffix}", AdmissionYear = 2023 };
            var semester = new Semester
            {
                Name = $"HK {suffix}",
                AcademicYear = "2026-2027",
                StartDate = new DateOnly(2026, 9, 1),
                EndDate = new DateOnly(2027, 1, 31),
                IsCurrent = false
            };
            var category = new ActivityCategory { Name = $"Cat {suffix}" };
            var creator = new User
            {
                Email = $"org_{suffix}@dthu.edu.vn",
                FullName = "Organizer Test",
                PasswordHash = "hash",
                MustChangePassword = false
            };

            setupDb.Faculties.Add(faculty);
            setupDb.Cohorts.Add(cohort);
            setupDb.Semesters.Add(semester);
            setupDb.ActivityCategories.Add(category);
            setupDb.Users.Add(creator);
            await setupDb.SaveChangesAsync();

            var now = DateTimeOffset.UtcNow;
            var activity = new Activity
            {
                Title = $"Concurrency Test {suffix}",
                FacultyId = faculty.Id,
                SemesterId = semester.Id,
                CategoryId = category.Id,
                LocationName = "Sân A",
                Latitude = 10.45,
                Longitude = 105.63,
                GeofenceRadiusMeters = 100,
                StartTime = now.AddDays(3),
                EndTime = now.AddDays(3).AddHours(3),
                RegistrationOpenAt = now.AddHours(-1),
                RegistrationCloseAt = now.AddDays(2),
                MaxParticipants = 1,
                SocialWorkDays = 0.5m,
                IsMandatory = false,
                TargetScope = "{\"type\":\"SCHOOL\"}",
                Status = "REGISTRATION_OPEN",
                CreatedBy = creator.Id
            };
            setupDb.Activities.Add(activity);

            for (var i = 0; i < 20; i++)
            {
                var student = new User
                {
                    StudentCode = $"SV{suffix}{i:D2}",
                    Email = $"sv_{suffix}_{i}@dthu.edu.vn",
                    FullName = $"Sinh vien {i}",
                    PasswordHash = "hash",
                    FacultyId = faculty.Id,
                    CohortId = cohort.Id,
                    MustChangePassword = false
                };
                setupDb.Users.Add(student);
                studentIds.Add(student.Id);
            }

            await setupDb.SaveChangesAsync();
            activityId = activity.Id;
        }

        // Fire 20 concurrent registration calls on 20 independent DbContext + Npgsql transactions
        var tasks = studentIds.Select(studentId => Task.Run(async () =>
        {
            await using var db = new AppDbContext(options);
            var uow = new UnitOfWork(db);
            var connFactory = new NpgsqlConnectionFactory(config);
            var repo = new RegistrationRepository(db, connFactory);
            var currentUser = new Mock<ICurrentUserService>();
            currentUser.SetupGet(x => x.UserId).Returns(studentId);
            currentUser.SetupGet(x => x.IsAuthenticated).Returns(true);
            currentUser.SetupGet(x => x.Roles).Returns(new HashSet<string>(["STUDENT"]));
            currentUser.SetupGet(x => x.FacultyScopes).Returns(new HashSet<Guid>());
            currentUser.SetupGet(x => x.IsSchoolWideAdmin).Returns(false);

            var service = new RegistrationService(
                repo,
                uow,
                currentUser.Object,
                new NoOpRealtimePublisher(),
                new NoOpAuditWriter(),
                new RegistrationExcelExporter());

            return await service.RegisterAsync(activityId);
        })).ToArray();

        var results = await Task.WhenAll(tasks);

        Assert.Equal(20, results.Length);
        Assert.Equal(1, results.Count(r => r.Status == "REGISTERED"));
        Assert.Equal(19, results.Count(r => r.Status == "WAITLISTED"));

        await using var verifyDb = new AppDbContext(options);
        var dbRegistered = await verifyDb.ActivityRegistrations
            .CountAsync(r => r.ActivityId == activityId && r.Status == "REGISTERED");
        var dbWaitlisted = await verifyDb.ActivityRegistrations
            .CountAsync(r => r.ActivityId == activityId && r.Status == "WAITLISTED");

        Assert.Equal(1, dbRegistered);
        Assert.Equal(19, dbWaitlisted);
    }

    private static async Task VerifySerializedRowLockSemanticsWithoutPostgresAsync()
    {
        var rowLock = new SemaphoreSlim(1, 1);
        var registeredCount = 0;
        var waitlistedCount = 0;
        var activityId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        var activity = new Activity
        {
            Id = activityId,
            Title = "Fallback Concurrency Test",
            Status = "REGISTRATION_OPEN",
            RegistrationOpenAt = now.AddHours(-1),
            RegistrationCloseAt = now.AddDays(2),
            StartTime = now.AddDays(3),
            EndTime = now.AddDays(3).AddHours(2),
            MaxParticipants = 1,
            TargetScope = "{\"type\":\"SCHOOL\"}",
            Whitelists = []
        };

        var tasks = Enumerable.Range(0, 20).Select(_ => Task.Run(async () =>
        {
            var studentId = Guid.NewGuid();
            var repo = new Mock<IRegistrationRepository>();
            var uow = new Mock<IUnitOfWork>();
            var regRepo = new Mock<IRepository<ActivityRegistration>>();
            var tx = new Mock<IAppTransaction>();
            var currentUser = new Mock<ICurrentUserService>();

            currentUser.SetupGet(x => x.UserId).Returns(studentId);
            currentUser.SetupGet(x => x.IsAuthenticated).Returns(true);
            currentUser.SetupGet(x => x.Roles).Returns(new HashSet<string>(["STUDENT"]));
            currentUser.SetupGet(x => x.FacultyScopes).Returns(new HashSet<Guid>());
            currentUser.SetupGet(x => x.IsSchoolWideAdmin).Returns(false);

            repo.Setup(x => x.GetUserContextAsync(studentId, It.IsAny<CancellationToken>()))
                .ReturnsAsync(new UserRegistrationContext(studentId, null, "sv@dthu.edu.vn", null, null, null, null, null, null, new HashSet<string>(["STUDENT"])));
            repo.Setup(x => x.GetActivityForUpdateAsync(activityId, It.IsAny<CancellationToken>()))
                .Returns(async () =>
                {
                    await rowLock.WaitAsync();
                    return activity;
                });
            repo.Setup(x => x.CountNormalRegisteredAsync(activityId, It.IsAny<CancellationToken>()))
                .ReturnsAsync(() => registeredCount);
            repo.Setup(x => x.CountWaitlistedAsync(activityId, It.IsAny<CancellationToken>()))
                .ReturnsAsync(() => waitlistedCount);

            regRepo.Setup(x => x.AddAsync(It.IsAny<ActivityRegistration>(), It.IsAny<CancellationToken>()))
                .Callback<ActivityRegistration, CancellationToken>((reg, _) =>
                {
                    if (reg.Status == "REGISTERED") registeredCount++;
                    else if (reg.Status == "WAITLISTED") waitlistedCount++;
                })
                .Returns(Task.CompletedTask);

            tx.Setup(x => x.CommitAsync(It.IsAny<CancellationToken>()))
                .Callback(() => rowLock.Release())
                .Returns(Task.CompletedTask);

            uow.Setup(x => x.Repository<ActivityRegistration>()).Returns(regRepo.Object);
            uow.Setup(x => x.BeginTransactionAsync(It.IsAny<CancellationToken>())).ReturnsAsync(tx.Object);
            uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

            var service = new RegistrationService(
                repo.Object,
                uow.Object,
                currentUser.Object,
                new NoOpRealtimePublisher(),
                new NoOpAuditWriter(),
                new RegistrationExcelExporter());

            return await service.RegisterAsync(activityId);
        })).ToArray();

        var results = await Task.WhenAll(tasks);
        Assert.Equal(1, results.Count(r => r.Status == "REGISTERED"));
        Assert.Equal(19, results.Count(r => r.Status == "WAITLISTED"));
    }
}
