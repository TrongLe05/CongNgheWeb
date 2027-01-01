using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Catalogs.DTOs;
using CongNgheWeb.Application.Features.Catalogs.Services;
using CongNgheWeb.Domain.Entities;
using Moq;

namespace CongNgheWeb.UnitTest.Catalogs;

public sealed class CatalogServiceTests
{
    private readonly Mock<ICatalogRepository> _catalogRepo = new();
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IRepository<Faculty>> _facultyRepo = new();
    private readonly Mock<IRepository<Cohort>> _cohortRepo = new();
    private readonly Mock<IRepository<ClassRoom>> _classRepo = new();
    private readonly Mock<IRepository<Semester>> _semesterRepo = new();
    private readonly Mock<IRepository<ActivityCategory>> _categoryRepo = new();
    private readonly Mock<IAppTransaction> _tx = new();
    private readonly CatalogService _sut;

    public CatalogServiceTests()
    {
        _uow.Setup(x => x.Repository<Faculty>()).Returns(_facultyRepo.Object);
        _uow.Setup(x => x.Repository<Cohort>()).Returns(_cohortRepo.Object);
        _uow.Setup(x => x.Repository<ClassRoom>()).Returns(_classRepo.Object);
        _uow.Setup(x => x.Repository<Semester>()).Returns(_semesterRepo.Object);
        _uow.Setup(x => x.Repository<ActivityCategory>()).Returns(_categoryRepo.Object);
        _uow.Setup(x => x.BeginTransactionAsync(It.IsAny<CancellationToken>())).ReturnsAsync(_tx.Object);
        _uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

        _sut = new CatalogService(_catalogRepo.Object, _uow.Object);
    }

    [Fact]
    public async Task CreateFacultyAsync_DuplicateCodeCaseInsensitive_ThrowsConflict()
    {
        _catalogRepo.Setup(x => x.FacultyCodeExistsAsync("cnkt", null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await Assert.ThrowsAsync<ConflictException>(() =>
            _sut.CreateFacultyAsync(new CreateFacultyRequest("cnkt", "Công nghệ Kỹ thuật", true)));
    }

    [Fact]
    public async Task DeleteFacultyAsync_HasReferencedClassesOrUsers_ThrowsConflict()
    {
        var facultyId = Guid.NewGuid();
        _catalogRepo.Setup(x => x.GetFacultyByIdAsync(facultyId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Faculty { Id = facultyId, Code = "CNTT", Name = "CNTT" });
        _catalogRepo.Setup(x => x.FacultyHasReferencesAsync(facultyId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await Assert.ThrowsAsync<ConflictException>(() => _sut.DeleteFacultyAsync(facultyId));
        _facultyRepo.Verify(x => x.Remove(It.IsAny<Faculty>()), Times.Never);
    }

    [Fact]
    public async Task DeleteCohortAsync_HasReferences_ThrowsConflict()
    {
        var cohortId = Guid.NewGuid();
        _catalogRepo.Setup(x => x.GetCohortByIdAsync(cohortId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Cohort { Id = cohortId, Code = "K23", Name = "Khóa 2023", AdmissionYear = 2023 });
        _catalogRepo.Setup(x => x.CohortHasReferencesAsync(cohortId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await Assert.ThrowsAsync<ConflictException>(() => _sut.DeleteCohortAsync(cohortId));
        _cohortRepo.Verify(x => x.Remove(It.IsAny<Cohort>()), Times.Never);
    }

    [Fact]
    public async Task CreateClassAsync_NonExistentFaculty_ThrowsNotFound()
    {
        var facultyId = Guid.NewGuid();
        var cohortId = Guid.NewGuid();
        _catalogRepo.Setup(x => x.ClassCodeExistsAsync("DHCNTT23A", null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
        _catalogRepo.Setup(x => x.GetFacultyByIdAsync(facultyId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((Faculty?)null);

        await Assert.ThrowsAsync<NotFoundException>(() =>
            _sut.CreateClassAsync(new CreateClassRoomRequest("DHCNTT23A", "ĐH CNTT 23A", facultyId, cohortId)));
    }

    [Fact]
    public async Task CreateSemesterAsync_EndDateNotAfterStartDate_ThrowsBadRequest()
    {
        var start = new DateOnly(2026, 9, 1);
        var end = new DateOnly(2026, 9, 1);

        await Assert.ThrowsAsync<BadRequestException>(() =>
            _sut.CreateSemesterAsync(new CreateSemesterRequest("HK1 2026-2027", "2026-2027", start, end, true)));
    }

    [Fact]
    public async Task CreateSemesterAsync_WithIsCurrentTrue_ClearsOtherCurrentSemestersInTransaction()
    {
        var start = new DateOnly(2026, 9, 1);
        var end = new DateOnly(2027, 1, 15);

        var result = await _sut.CreateSemesterAsync(
            new CreateSemesterRequest("HK1 2026-2027", "2026-2027", start, end, true));

        Assert.True(result.IsCurrent);
        _uow.Verify(x => x.BeginTransactionAsync(It.IsAny<CancellationToken>()), Times.Once);
        _catalogRepo.Verify(x => x.ClearCurrentSemesterFlagAsync(null, It.IsAny<CancellationToken>()), Times.Once);
        _tx.Verify(x => x.CommitAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task UpdateSemesterAsync_SettingIsCurrentTrue_ClearsOtherCurrentSemestersInTransaction()
    {
        var semesterId = Guid.NewGuid();
        var semester = new Semester
        {
            Id = semesterId,
            Name = "HK2 2026-2027",
            AcademicYear = "2026-2027",
            StartDate = new DateOnly(2027, 2, 1),
            EndDate = new DateOnly(2027, 6, 30),
            IsCurrent = false
        };
        _catalogRepo.Setup(x => x.GetSemesterByIdAsync(semesterId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(semester);

        var result = await _sut.UpdateSemesterAsync(
            semesterId,
            new UpdateSemesterRequest("HK2 2026-2027", "2026-2027", semester.StartDate, semester.EndDate, true));

        Assert.True(result.IsCurrent);
        _uow.Verify(x => x.BeginTransactionAsync(It.IsAny<CancellationToken>()), Times.Once);
        _catalogRepo.Verify(x => x.ClearCurrentSemesterFlagAsync(semesterId, It.IsAny<CancellationToken>()), Times.Once);
        _tx.Verify(x => x.CommitAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task DeleteActivityCategoryAsync_HasReferencedActivities_ThrowsConflict()
    {
        var catId = Guid.NewGuid();
        _catalogRepo.Setup(x => x.GetActivityCategoryByIdAsync(catId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ActivityCategory { Id = catId, Name = "Tình nguyện" });
        _catalogRepo.Setup(x => x.ActivityCategoryHasReferencesAsync(catId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        await Assert.ThrowsAsync<ConflictException>(() => _sut.DeleteActivityCategoryAsync(catId));
        _categoryRepo.Verify(x => x.Remove(It.IsAny<ActivityCategory>()), Times.Never);
    }
}
