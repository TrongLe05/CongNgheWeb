using System.Net.Mail;
using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Users.DTOs;
using CongNgheWeb.Domain.Entities;

namespace CongNgheWeb.Application.Features.Users.Services;

public sealed class UserManagementService : IUserManagementService
{
    private readonly IUserManagementRepository _userRepo;
    private readonly IAuthRepository _authRepo;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IDefaultPasswordGenerator _passwordGenerator;
    private readonly IStudentImportParser _importParser;
    private readonly IPermissionCacheInvalidator _cacheInvalidator;
    private readonly IMandatoryAssignmentService _mandatoryAssignmentService;
    private readonly IAuditWriter _auditWriter;
    private readonly ICurrentUserService _currentUser;

    public UserManagementService(
        IUserManagementRepository userRepo,
        IAuthRepository authRepo,
        IUnitOfWork unitOfWork,
        IPasswordHasher passwordHasher,
        IDefaultPasswordGenerator passwordGenerator,
        IStudentImportParser importParser,
        IPermissionCacheInvalidator cacheInvalidator,
        IMandatoryAssignmentService mandatoryAssignmentService,
        IAuditWriter auditWriter,
        ICurrentUserService currentUser)
    {
        _userRepo = userRepo;
        _authRepo = authRepo;
        _unitOfWork = unitOfWork;
        _passwordHasher = passwordHasher;
        _passwordGenerator = passwordGenerator;
        _importParser = importParser;
        _cacheInvalidator = cacheInvalidator;
        _mandatoryAssignmentService = mandatoryAssignmentService;
        _auditWriter = auditWriter;
        _currentUser = currentUser;
    }

    public Task<PagedResult<UserListItemDto>> GetUsersAsync(UserQueryParams query, CancellationToken cancellationToken = default)
    {
        var normalized = query with
        {
            Page = Math.Max(1, query.Page),
            PageSize = Math.Clamp(query.PageSize, 1, 100)
        };
        return _userRepo.GetUsersAsync(normalized, cancellationToken);
    }

    public async Task<UserDetailDto> GetUserByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await _userRepo.GetUserDetailAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");
    }

    public async Task<CreateUserResponse> CreateUserAsync(
        CreateUserRequest request,
        Guid? actorId,
        CancellationToken cancellationToken = default)
    {
        var email = NormalizeEmail(request.Email);
        var fullName = NormalizeRequired(request.FullName, "Họ và tên", 200);
        var studentCode = string.IsNullOrWhiteSpace(request.StudentCode) ? null : request.StudentCode.Trim();

        if (await _userRepo.EmailExistsAsync(email, null, cancellationToken))
        {
            throw new ConflictException($"Email '{email}' đã tồn tại trong hệ thống.");
        }

        if (studentCode is not null && await _userRepo.StudentCodeExistsAsync(studentCode, null, cancellationToken))
        {
            throw new ConflictException($"MSSV '{studentCode}' đã tồn tại trong hệ thống.");
        }

        if (!_currentUser.IsSchoolWideAdmin)
        {
            if (!request.FacultyId.HasValue || !_currentUser.CanManageFaculty(request.FacultyId.Value))
            {
                throw new ForbiddenException("Bạn không có quyền tạo tài khoản ngoài phạm vi Khoa phụ trách.");
            }
        }

        string? facultyCode = null;
        if (request.FacultyId.HasValue)
        {
            var faculty = await _userRepo.GetFacultyByIdAsync(request.FacultyId.Value, cancellationToken)
                ?? throw new NotFoundException("Không tìm thấy khoa đã chọn.");
            facultyCode = faculty.Code;
        }

        var rawPassword = _passwordGenerator.GenerateByMode(request.PasswordMode, studentCode, facultyCode);
        var user = new User
        {
            StudentCode = studentCode,
            Email = email,
            PasswordHash = _passwordHasher.Hash(rawPassword),
            FullName = fullName,
            Phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim(),
            Address = string.IsNullOrWhiteSpace(request.Address) ? null : request.Address.Trim(),
            FacultyId = request.FacultyId,
            ClassId = request.ClassId,
            CohortId = request.CohortId,
            MustChangePassword = true,
            IsLocked = false,
            IsDeleted = false,
            CreatedAt = DateTimeOffset.UtcNow
        };

        var roleAssignments = (request.RoleAssignments ?? []).ToList();

        var isStudent = false;
        var userRoles = new List<UserRole>();

        if (roleAssignments.Count > 0)
        {
            if (!_currentUser.HasPermission("roles.manage"))
            {
                throw new ForbiddenException("Bạn cần quyền 'roles.manage' để gán vai trò khi tạo tài khoản.");
            }

            var roleIds = roleAssignments.Select(r => r.RoleId).Distinct().ToList();
            var roles = await _userRepo.GetRolesByIdsAsync(roleIds, cancellationToken);
            if (roles.Count != roleIds.Count)
            {
                throw new NotFoundException("Một hoặc nhiều vai trò không tồn tại.");
            }

            var roleMap = roles.ToDictionary(r => r.Id);
            var normalizedAssignments = new HashSet<(Guid RoleId, Guid? FacultyId)>();
            foreach (var item in roleAssignments)
            {
                var role = roleMap[item.RoleId];
                var isFacultyScoped = string.Equals(role.ScopeType, "FACULTY", StringComparison.OrdinalIgnoreCase);
                if (isFacultyScoped && item.FacultyId is null)
                {
                    throw new BadRequestException($"Vai trò '{role.Name}' yêu cầu chọn phạm vi Khoa.");
                }
                if (string.Equals(role.Code, "STUDENT", StringComparison.OrdinalIgnoreCase))
                {
                    isStudent = true;
                }
                var effectiveFacultyId = isFacultyScoped ? item.FacultyId : null;
                if (normalizedAssignments.Add((role.Id, effectiveFacultyId)))
                {
                    userRoles.Add(new UserRole
                    {
                        UserId = user.Id,
                        RoleId = role.Id,
                        FacultyId = effectiveFacultyId
                    });
                }
            }
        }
        else if (studentCode is not null)
        {
            var studentRole = await _userRepo.GetRoleByCodeAsync("STUDENT", cancellationToken);
            if (studentRole is not null)
            {
                isStudent = true;
                userRoles.Add(new UserRole { UserId = user.Id, RoleId = studentRole.Id, FacultyId = null });
            }
        }

        await using var tx = await _unitOfWork.BeginTransactionAsync(cancellationToken);
        await _unitOfWork.Repository<User>().AddAsync(user, cancellationToken);
        if (userRoles.Count > 0)
        {
            await _unitOfWork.Repository<UserRole>().AddRangeAsync(userRoles, cancellationToken);
        }
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        if (isStudent)
        {
            await _mandatoryAssignmentService.AssignForNewStudentsAsync([user.Id], cancellationToken);
        }

        await _auditWriter.WriteAsync(
            actorId,
            "USER_CREATE",
            "User",
            user.Id.ToString(),
            afterData: new { user.Email, user.StudentCode, user.FullName },
            cancellationToken: cancellationToken);

        var detail = await _userRepo.GetUserDetailAsync(user.Id, cancellationToken)
            ?? new UserDetailDto(
                user.Id, user.StudentCode, user.Email, user.FullName, user.AvatarUrl, user.Phone, user.Address,
                user.FacultyId, facultyCode, null, user.ClassId, null, null, user.CohortId, null, null,
                user.IsLocked, user.MustChangePassword, user.CreatedAt, [], []);

        return new CreateUserResponse(detail, rawPassword);
    }

    public async Task<UserDetailDto> UpdateUserAsync(
        Guid id,
        UpdateUserRequest request,
        Guid? actorId,
        CancellationToken cancellationToken = default)
    {
        var user = await _userRepo.GetActiveUserByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        await EnsureCanManageTargetUserAsync(user, request.FacultyId, cancellationToken);

        var email = NormalizeEmail(request.Email);
        var fullName = NormalizeRequired(request.FullName, "Họ và tên", 200);
        var studentCode = string.IsNullOrWhiteSpace(request.StudentCode) ? null : request.StudentCode.Trim();

        if (!string.Equals(user.Email, email, StringComparison.OrdinalIgnoreCase) &&
            await _userRepo.EmailExistsAsync(email, id, cancellationToken))
        {
            throw new ConflictException($"Email '{email}' đã tồn tại trong hệ thống.");
        }

        if (studentCode is not null &&
            !string.Equals(user.StudentCode, studentCode, StringComparison.OrdinalIgnoreCase) &&
            await _userRepo.StudentCodeExistsAsync(studentCode, id, cancellationToken))
        {
            throw new ConflictException($"MSSV '{studentCode}' đã tồn tại trong hệ thống.");
        }

        var before = new { user.StudentCode, user.Email, user.FullName, user.FacultyId, user.ClassId, user.CohortId };
        user.StudentCode = studentCode;
        user.Email = email;
        user.FullName = fullName;
        user.Phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim();
        user.Address = string.IsNullOrWhiteSpace(request.Address) ? null : request.Address.Trim();
        user.FacultyId = request.FacultyId;
        user.ClassId = request.ClassId;
        user.CohortId = request.CohortId;

        _unitOfWork.Repository<User>().Update(user);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _auditWriter.WriteAsync(
            actorId,
            "USER_UPDATE",
            "User",
            user.Id.ToString(),
            beforeData: before,
            afterData: new { user.StudentCode, user.Email, user.FullName, user.FacultyId, user.ClassId, user.CohortId },
            cancellationToken: cancellationToken);

        return await _userRepo.GetUserDetailAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");
    }

    public async Task<UserDetailDto> SetLockStatusAsync(
        Guid id,
        LockUserRequest request,
        Guid actorId,
        CancellationToken cancellationToken = default)
    {
        var user = await _userRepo.GetActiveUserByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        await EnsureCanManageTargetUserAsync(user, null, cancellationToken);

        if (request.IsLocked)
        {
            if (id == actorId)
            {
                throw new ConflictException("Không thể tự khóa tài khoản của chính mình.");
            }

            if (await _userRepo.UserHasRoleCodeAsync(id, "ADMIN", cancellationToken))
            {
                var remainingAdmins = await _userRepo.CountActiveAdminUsersExcludingAsync(id, cancellationToken);
                if (remainingAdmins <= 0)
                {
                    throw new ConflictException("Không thể khóa tài khoản ADMIN hoạt động cuối cùng.");
                }
            }
        }

        user.IsLocked = request.IsLocked;
        _unitOfWork.Repository<User>().Update(user);

        if (request.IsLocked)
        {
            await _authRepo.RevokeAllUserRefreshTokensAsync(id, DateTimeOffset.UtcNow, cancellationToken);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        _cacheInvalidator.InvalidateUser(id);

        await _auditWriter.WriteAsync(
            actorId,
            request.IsLocked ? "USER_LOCK" : "USER_UNLOCK",
            "User",
            id.ToString(),
            afterData: new { user.IsLocked },
            cancellationToken: cancellationToken);

        return await _userRepo.GetUserDetailAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");
    }

    public async Task<ResetPasswordAdminResponse> ResetPasswordAsync(
        Guid id,
        ResetPasswordAdminRequest request,
        Guid? actorId,
        CancellationToken cancellationToken = default)
    {
        var user = await _userRepo.GetActiveUserByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        await EnsureCanManageTargetUserAsync(user, null, cancellationToken);

        var rawPassword = _passwordGenerator.GenerateByMode(request.PasswordMode, user.StudentCode, user.Faculty?.Code);
        user.PasswordHash = _passwordHasher.Hash(rawPassword);
        user.MustChangePassword = true;

        _unitOfWork.Repository<User>().Update(user);
        await _authRepo.RevokeAllUserRefreshTokensAsync(id, DateTimeOffset.UtcNow, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        _cacheInvalidator.InvalidateUser(id);

        await _auditWriter.WriteAsync(
            actorId,
            "USER_RESET_PASSWORD",
            "User",
            id.ToString(),
            cancellationToken: cancellationToken);

        return new ResetPasswordAdminResponse(id, rawPassword, true);
    }

    public async Task DeleteUserAsync(Guid id, Guid actorId, CancellationToken cancellationToken = default)
    {
        var user = await _userRepo.GetActiveUserByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tài khoản người dùng.");

        await EnsureCanManageTargetUserAsync(user, null, cancellationToken);

        if (id == actorId)
        {
            throw new ConflictException("Không thể tự xóa tài khoản của chính mình.");
        }

        if (await _userRepo.UserHasRoleCodeAsync(id, "ADMIN", cancellationToken))
        {
            var remainingAdmins = await _userRepo.CountActiveAdminUsersExcludingAsync(id, cancellationToken);
            if (remainingAdmins <= 0)
            {
                throw new ConflictException("Không thể xóa tài khoản ADMIN hoạt động cuối cùng.");
            }
        }

        user.IsDeleted = true;
        user.DeletedAt = DateTimeOffset.UtcNow;
        _unitOfWork.Repository<User>().Update(user);
        await _authRepo.RevokeAllUserRefreshTokensAsync(id, DateTimeOffset.UtcNow, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        _cacheInvalidator.InvalidateUser(id);

        await _auditWriter.WriteAsync(
            actorId,
            "USER_SOFT_DELETE",
            "User",
            id.ToString(),
            cancellationToken: cancellationToken);
    }

    public byte[] GenerateImportTemplate() => _importParser.GenerateTemplateXlsx();

    public async Task<ImportStudentsResult> ImportStudentsAsync(
        Stream fileStream,
        string fileName,
        Guid classId,
        string passwordMode,
        Guid? actorId,
        CancellationToken cancellationToken = default)
    {
        var classRoom = await _userRepo.GetClassWithRelationsByIdAsync(classId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lớp học đã chọn.");

        if (!_currentUser.IsSchoolWideAdmin && !_currentUser.CanManageFaculty(classRoom.FacultyId))
        {
            throw new ForbiddenException("Bạn không có quyền import sinh viên cho lớp ngoài phạm vi Khoa phụ trách.");
        }

        var studentRole = await _userRepo.GetRoleByCodeAsync("STUDENT", cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy vai trò hệ thống STUDENT.");

        var parsedRows = _importParser.Parse(fileStream, fileName);
        if (parsedRows.Count == 0)
        {
            return new ImportStudentsResult(0, 0, [], []);
        }

        var existingEmails = await _userRepo.GetExistingEmailsAsync(
            parsedRows.Where(r => !string.IsNullOrWhiteSpace(r.Email)).Select(r => r.Email),
            cancellationToken);
        var existingCodes = await _userRepo.GetExistingStudentCodesAsync(
            parsedRows.Where(r => !string.IsNullOrWhiteSpace(r.StudentCode)).Select(r => r.StudentCode),
            cancellationToken);

        var seenEmails = new HashSet<string>(existingEmails, StringComparer.OrdinalIgnoreCase);
        var seenCodes = new HashSet<string>(existingCodes, StringComparer.OrdinalIgnoreCase);

        var errors = new List<ImportRowError>();
        var credentials = new List<GeneratedCredentialItem>();
        var usersToAdd = new List<User>();
        var userRolesToAdd = new List<UserRole>();

        foreach (var row in parsedRows)
        {
            if (string.IsNullOrWhiteSpace(row.StudentCode))
            {
                errors.Add(new ImportRowError(row.RowNumber, "Thiếu MSSV (StudentCode)."));
                continue;
            }
            if (string.IsNullOrWhiteSpace(row.FullName))
            {
                errors.Add(new ImportRowError(row.RowNumber, "Thiếu Họ và tên (FullName)."));
                continue;
            }
            if (string.IsNullOrWhiteSpace(row.Email) || !IsValidEmail(row.Email))
            {
                errors.Add(new ImportRowError(row.RowNumber, "Email không hợp lệ hoặc bị bỏ trống."));
                continue;
            }

            if (seenCodes.Contains(row.StudentCode))
            {
                errors.Add(new ImportRowError(row.RowNumber, $"Trùng MSSV '{row.StudentCode}'."));
                continue;
            }

            if (seenEmails.Contains(row.Email))
            {
                errors.Add(new ImportRowError(row.RowNumber, $"Trùng Email '{row.Email}'."));
                continue;
            }

            seenCodes.Add(row.StudentCode);
            seenEmails.Add(row.Email);

            var rawPassword = _passwordGenerator.GenerateByMode(passwordMode, row.StudentCode, classRoom.Faculty.Code);
            var user = new User
            {
                StudentCode = row.StudentCode,
                Email = row.Email.ToLowerInvariant(),
                PasswordHash = _passwordHasher.Hash(rawPassword),
                FullName = row.FullName,
                Phone = row.Phone,
                Address = row.Address,
                FacultyId = classRoom.FacultyId,
                ClassId = classRoom.Id,
                CohortId = classRoom.CohortId,
                MustChangePassword = true,
                IsLocked = false,
                IsDeleted = false,
                CreatedAt = DateTimeOffset.UtcNow
            };

            usersToAdd.Add(user);
            userRolesToAdd.Add(new UserRole
            {
                UserId = user.Id,
                RoleId = studentRole.Id,
                FacultyId = null
            });
            credentials.Add(new GeneratedCredentialItem(
                row.RowNumber,
                row.StudentCode,
                user.Email,
                row.FullName,
                rawPassword));
        }

        if (usersToAdd.Count > 0)
        {
            await using var tx = await _unitOfWork.BeginTransactionAsync(cancellationToken);
            await _unitOfWork.Repository<User>().AddRangeAsync(usersToAdd, cancellationToken);
            await _unitOfWork.Repository<UserRole>().AddRangeAsync(userRolesToAdd, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);

            await _mandatoryAssignmentService.AssignForNewStudentsAsync(
                usersToAdd.Select(u => u.Id).ToList(),
                cancellationToken);
        }

        await _auditWriter.WriteAsync(
            actorId,
            "USER_BULK_IMPORT",
            "User",
            classId.ToString(),
            afterData: new { ImportedCount = usersToAdd.Count, FailedCount = errors.Count, FileName = fileName },
            cancellationToken: cancellationToken);

        return new ImportStudentsResult(usersToAdd.Count, errors.Count, errors, credentials);
    }

    private static string NormalizeEmail(string? email)
    {
        var trimmed = email?.Trim().ToLowerInvariant() ?? string.Empty;
        if (!IsValidEmail(trimmed))
        {
            throw new BadRequestException("Địa chỉ email không hợp lệ.");
        }
        return trimmed;
    }

    private static bool IsValidEmail(string email)
    {
        try
        {
            var addr = new MailAddress(email);
            return string.Equals(addr.Address, email.Trim(), StringComparison.OrdinalIgnoreCase) &&
                   addr.Host.Contains('.');
        }
        catch
        {
            return false;
        }
    }

    private async Task EnsureCanManageTargetUserAsync(
        User targetUser,
        Guid? newFacultyId,
        CancellationToken cancellationToken)
    {
        if (_currentUser.IsSchoolWideAdmin)
        {
            return;
        }

        if (await _userRepo.UserHasRoleCodeAsync(targetUser.Id, "ADMIN", cancellationToken))
        {
            throw new ForbiddenException("Bạn không có quyền thao tác trên tài khoản Quản trị viên toàn trường.");
        }

        if (!targetUser.FacultyId.HasValue || !_currentUser.CanManageFaculty(targetUser.FacultyId.Value))
        {
            throw new ForbiddenException("Bạn không có quyền quản lý tài khoản ngoài phạm vi Khoa phụ trách.");
        }

        if (newFacultyId.HasValue && !_currentUser.CanManageFaculty(newFacultyId.Value))
        {
            throw new ForbiddenException("Bạn không có quyền chuyển tài khoản sang Khoa ngoài phạm vi phụ trách.");
        }
    }

    private static string NormalizeRequired(string? value, string fieldLabel, int maxLength)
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
}
