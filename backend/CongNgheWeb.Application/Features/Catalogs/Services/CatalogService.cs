using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Catalogs.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Features.Catalogs.Services;

public sealed class CatalogService : ICatalogService
{
    private readonly ICatalogRepository _catalogRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CatalogService(ICatalogRepository catalogRepository, IUnitOfWork unitOfWork)
    {
        _catalogRepository = catalogRepository;
        _unitOfWork = unitOfWork;
    }

    // ==================== FACULTIES ====================

    public Task<PagedResult<FacultyDto>> GetFacultiesAsync(CatalogQueryParams query, CancellationToken cancellationToken = default)
        => _catalogRepository.GetFacultiesAsync(NormalizeQuery(query), cancellationToken);

    public async Task<FacultyDto> GetFacultyByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetFacultyByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy khoa.");
        return new FacultyDto(entity.Id, entity.Code, entity.Name, entity.IsActive);
    }

    public async Task<FacultyDto> CreateFacultyAsync(CreateFacultyRequest request, CancellationToken cancellationToken = default)
    {
        var code = RequireTrimmed(request.Code, "Mã khoa", 50);
        var name = RequireTrimmed(request.Name, "Tên khoa", 200);

        if (await _catalogRepository.FacultyCodeExistsAsync(code, null, cancellationToken))
        {
            throw new ConflictException("Mã khoa đã tồn tại.");
        }

        var entity = new Faculty
        {
            Code = code,
            Name = name,
            IsActive = request.IsActive
        };

        await _unitOfWork.Repository<Faculty>().AddAsync(entity, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new FacultyDto(entity.Id, entity.Code, entity.Name, entity.IsActive);
    }

    public async Task<FacultyDto> UpdateFacultyAsync(Guid id, UpdateFacultyRequest request, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetFacultyByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy khoa.");

        var code = RequireTrimmed(request.Code, "Mã khoa", 50);
        var name = RequireTrimmed(request.Name, "Tên khoa", 200);

        if (await _catalogRepository.FacultyCodeExistsAsync(code, id, cancellationToken))
        {
            throw new ConflictException("Mã khoa đã tồn tại.");
        }

        entity.Code = code;
        entity.Name = name;
        entity.IsActive = request.IsActive;

        _unitOfWork.Repository<Faculty>().Update(entity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new FacultyDto(entity.Id, entity.Code, entity.Name, entity.IsActive);
    }

    public async Task DeleteFacultyAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetFacultyByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy khoa.");

        if (await _catalogRepository.FacultyHasReferencesAsync(id, cancellationToken))
        {
            throw new ConflictException("Không thể xóa khoa đang có dữ liệu liên kết.");
        }

        _unitOfWork.Repository<Faculty>().Remove(entity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    // ==================== COHORTS ====================

    public Task<PagedResult<CohortDto>> GetCohortsAsync(CatalogQueryParams query, CancellationToken cancellationToken = default)
        => _catalogRepository.GetCohortsAsync(NormalizeQuery(query), cancellationToken);

    public async Task<CohortDto> GetCohortByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetCohortByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy khóa học.");
        return new CohortDto(entity.Id, entity.Code, entity.Name, entity.AdmissionYear);
    }

    public async Task<CohortDto> CreateCohortAsync(CreateCohortRequest request, CancellationToken cancellationToken = default)
    {
        var code = RequireTrimmed(request.Code, "Mã khóa học", 50);
        var name = RequireTrimmed(request.Name, "Tên khóa học", 200);
        ValidateAdmissionYear(request.AdmissionYear);

        if (await _catalogRepository.CohortCodeExistsAsync(code, null, cancellationToken))
        {
            throw new ConflictException("Mã khóa học đã tồn tại.");
        }

        var entity = new Cohort
        {
            Code = code,
            Name = name,
            AdmissionYear = request.AdmissionYear
        };

        await _unitOfWork.Repository<Cohort>().AddAsync(entity, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new CohortDto(entity.Id, entity.Code, entity.Name, entity.AdmissionYear);
    }

    public async Task<CohortDto> UpdateCohortAsync(Guid id, UpdateCohortRequest request, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetCohortByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy khóa học.");

        var code = RequireTrimmed(request.Code, "Mã khóa học", 50);
        var name = RequireTrimmed(request.Name, "Tên khóa học", 200);
        ValidateAdmissionYear(request.AdmissionYear);

        if (await _catalogRepository.CohortCodeExistsAsync(code, id, cancellationToken))
        {
            throw new ConflictException("Mã khóa học đã tồn tại.");
        }

        entity.Code = code;
        entity.Name = name;
        entity.AdmissionYear = request.AdmissionYear;

        _unitOfWork.Repository<Cohort>().Update(entity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new CohortDto(entity.Id, entity.Code, entity.Name, entity.AdmissionYear);
    }

    public async Task DeleteCohortAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetCohortByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy khóa học.");

        if (await _catalogRepository.CohortHasReferencesAsync(id, cancellationToken))
        {
            throw new ConflictException("Không thể xóa khóa học đang có dữ liệu liên kết.");
        }

        _unitOfWork.Repository<Cohort>().Remove(entity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    // ==================== CLASSES ====================

    public Task<PagedResult<ClassRoomDto>> GetClassesAsync(ClassQueryParams query, CancellationToken cancellationToken = default)
    {
        var normalized = query with
        {
            Page = Math.Max(1, query.Page),
            PageSize = Math.Clamp(query.PageSize, 1, 100)
        };
        return _catalogRepository.GetClassesAsync(normalized, cancellationToken);
    }

    public async Task<ClassRoomDto> GetClassByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await _catalogRepository.GetClassDtoByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lớp học.");
    }

    public async Task<ClassRoomDto> CreateClassAsync(CreateClassRoomRequest request, CancellationToken cancellationToken = default)
    {
        var code = RequireTrimmed(request.Code, "Mã lớp", 50);
        var name = RequireTrimmed(request.Name, "Tên lớp", 200);

        if (await _catalogRepository.ClassCodeExistsAsync(code, null, cancellationToken))
        {
            throw new ConflictException("Mã lớp đã tồn tại.");
        }

        var faculty = await _catalogRepository.GetFacultyByIdAsync(request.FacultyId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy khoa đã chọn.");
        var cohort = await _catalogRepository.GetCohortByIdAsync(request.CohortId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy khóa học đã chọn.");

        var entity = new ClassRoom
        {
            Code = code,
            Name = name,
            FacultyId = faculty.Id,
            CohortId = cohort.Id
        };

        await _unitOfWork.Repository<ClassRoom>().AddAsync(entity, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new ClassRoomDto(
            entity.Id, entity.Code, entity.Name,
            faculty.Id, faculty.Code, faculty.Name,
            cohort.Id, cohort.Code, cohort.Name);
    }

    public async Task<ClassRoomDto> UpdateClassAsync(Guid id, UpdateClassRoomRequest request, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetClassByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lớp học.");

        var code = RequireTrimmed(request.Code, "Mã lớp", 50);
        var name = RequireTrimmed(request.Name, "Tên lớp", 200);

        if (await _catalogRepository.ClassCodeExistsAsync(code, id, cancellationToken))
        {
            throw new ConflictException("Mã lớp đã tồn tại.");
        }

        var faculty = await _catalogRepository.GetFacultyByIdAsync(request.FacultyId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy khoa đã chọn.");
        var cohort = await _catalogRepository.GetCohortByIdAsync(request.CohortId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy khóa học đã chọn.");

        entity.Code = code;
        entity.Name = name;
        entity.FacultyId = faculty.Id;
        entity.CohortId = cohort.Id;

        _unitOfWork.Repository<ClassRoom>().Update(entity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new ClassRoomDto(
            entity.Id, entity.Code, entity.Name,
            faculty.Id, faculty.Code, faculty.Name,
            cohort.Id, cohort.Code, cohort.Name);
    }

    public async Task DeleteClassAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetClassByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lớp học.");

        if (await _catalogRepository.ClassHasReferencesAsync(id, cancellationToken))
        {
            throw new ConflictException("Không thể xóa lớp học đang có sinh viên liên kết.");
        }

        _unitOfWork.Repository<ClassRoom>().Remove(entity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    // ==================== SEMESTERS ====================

    public Task<PagedResult<SemesterDto>> GetSemestersAsync(CatalogQueryParams query, CancellationToken cancellationToken = default)
        => _catalogRepository.GetSemestersAsync(NormalizeQuery(query), cancellationToken);

    public async Task<SemesterDto> GetSemesterByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetSemesterByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy học kỳ.");
        return ToSemesterDto(entity);
    }

    public async Task<SemesterDto> CreateSemesterAsync(CreateSemesterRequest request, CancellationToken cancellationToken = default)
    {
        var name = RequireTrimmed(request.Name, "Tên học kỳ", 150);
        var academicYear = RequireTrimmed(request.AcademicYear, "Năm học", 30);
        ValidateSemesterDates(request.StartDate, request.EndDate);

        var entity = new Semester
        {
            Name = name,
            AcademicYear = academicYear,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            IsCurrent = request.IsCurrent
        };

        if (request.IsCurrent)
        {
            await using var tx = await _unitOfWork.BeginTransactionAsync(cancellationToken);
            await _catalogRepository.ClearCurrentSemesterFlagAsync(null, cancellationToken);
            await _unitOfWork.Repository<Semester>().AddAsync(entity, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
        }
        else
        {
            await _unitOfWork.Repository<Semester>().AddAsync(entity, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return ToSemesterDto(entity);
    }

    public async Task<SemesterDto> UpdateSemesterAsync(Guid id, UpdateSemesterRequest request, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetSemesterByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy học kỳ.");

        var name = RequireTrimmed(request.Name, "Tên học kỳ", 150);
        var academicYear = RequireTrimmed(request.AcademicYear, "Năm học", 30);
        ValidateSemesterDates(request.StartDate, request.EndDate);

        entity.Name = name;
        entity.AcademicYear = academicYear;
        entity.StartDate = request.StartDate;
        entity.EndDate = request.EndDate;
        entity.IsCurrent = request.IsCurrent;

        if (request.IsCurrent)
        {
            await using var tx = await _unitOfWork.BeginTransactionAsync(cancellationToken);
            await _catalogRepository.ClearCurrentSemesterFlagAsync(id, cancellationToken);
            _unitOfWork.Repository<Semester>().Update(entity);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
        }
        else
        {
            _unitOfWork.Repository<Semester>().Update(entity);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return ToSemesterDto(entity);
    }

    public async Task DeleteSemesterAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetSemesterByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy học kỳ.");

        if (await _catalogRepository.SemesterHasReferencesAsync(id, cancellationToken))
        {
            throw new ConflictException("Không thể xóa học kỳ đang có hoạt động liên kết.");
        }

        _unitOfWork.Repository<Semester>().Remove(entity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    // ==================== ACTIVITY CATEGORIES ====================

    public Task<PagedResult<ActivityCategoryDto>> GetActivityCategoriesAsync(CatalogQueryParams query, CancellationToken cancellationToken = default)
        => _catalogRepository.GetActivityCategoriesAsync(NormalizeQuery(query), cancellationToken);

    public async Task<ActivityCategoryDto> GetActivityCategoryByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetActivityCategoryByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy loại hoạt động.");
        return new ActivityCategoryDto(entity.Id, entity.Name, entity.Description);
    }

    public async Task<ActivityCategoryDto> CreateActivityCategoryAsync(CreateActivityCategoryRequest request, CancellationToken cancellationToken = default)
    {
        var name = RequireTrimmed(request.Name, "Tên loại hoạt động", 150);
        var description = NormalizeOptional(request.Description, 1000);

        if (await _catalogRepository.ActivityCategoryNameExistsAsync(name, null, cancellationToken))
        {
            throw new ConflictException("Tên loại hoạt động đã tồn tại.");
        }

        var entity = new ActivityCategory
        {
            Name = name,
            Description = description
        };

        await _unitOfWork.Repository<ActivityCategory>().AddAsync(entity, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new ActivityCategoryDto(entity.Id, entity.Name, entity.Description);
    }

    public async Task<ActivityCategoryDto> UpdateActivityCategoryAsync(Guid id, UpdateActivityCategoryRequest request, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetActivityCategoryByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy loại hoạt động.");

        var name = RequireTrimmed(request.Name, "Tên loại hoạt động", 150);
        var description = NormalizeOptional(request.Description, 1000);

        if (await _catalogRepository.ActivityCategoryNameExistsAsync(name, id, cancellationToken))
        {
            throw new ConflictException("Tên loại hoạt động đã tồn tại.");
        }

        entity.Name = name;
        entity.Description = description;

        _unitOfWork.Repository<ActivityCategory>().Update(entity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new ActivityCategoryDto(entity.Id, entity.Name, entity.Description);
    }

    public async Task DeleteActivityCategoryAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _catalogRepository.GetActivityCategoryByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy loại hoạt động.");

        if (await _catalogRepository.ActivityCategoryHasReferencesAsync(id, cancellationToken))
        {
            throw new ConflictException("Không thể xóa loại hoạt động đang có hoạt động liên kết.");
        }

        _unitOfWork.Repository<ActivityCategory>().Remove(entity);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    // ==================== HELPERS ====================

    private static CatalogQueryParams NormalizeQuery(CatalogQueryParams query) => query with
    {
        Page = Math.Max(1, query.Page),
        PageSize = Math.Clamp(query.PageSize, 1, 100)
    };

    private static string RequireTrimmed(string? value, string fieldLabel, int maxLength)
    {
        var trimmed = value?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            throw new BadRequestException($"{fieldLabel} là bắt buộc.");
        }
        if (trimmed.Length > maxLength)
        {
            throw new BadRequestException($"{fieldLabel} không được vượt quá {maxLength} ký tự.");
        }
        return trimmed;
    }

    private static string? NormalizeOptional(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        if (trimmed.Length > maxLength)
        {
            throw new BadRequestException($"Mô tả không được vượt quá {maxLength} ký tự.");
        }
        return trimmed;
    }

    private static void ValidateAdmissionYear(int year)
    {
        if (year < 1950 || year > 2100)
        {
            throw new BadRequestException("Năm tuyển sinh không hợp lệ (1950 - 2100).");
        }
    }

    private static void ValidateSemesterDates(DateOnly startDate, DateOnly endDate)
    {
        if (endDate <= startDate)
        {
            throw new BadRequestException("Ngày kết thúc phải lớn hơn ngày bắt đầu.");
        }
    }

    private static SemesterDto ToSemesterDto(Semester s)
        => new(s.Id, s.Name, s.AcademicYear, s.StartDate, s.EndDate, s.IsCurrent);
}
