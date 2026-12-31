using System.Text.RegularExpressions;
using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Users.DTOs;

namespace CongNgheWeb.Application.Features.Users.Services;

public sealed partial class ProfileService : IProfileService
{
    private const decimal DefaultTargetSocialWorkDays = 8.0m;

    private readonly IUserManagementRepository _userRepo;
    private readonly IUnitOfWork _unitOfWork;

    public ProfileService(IUserManagementRepository userRepo, IUnitOfWork unitOfWork)
    {
        _userRepo = userRepo;
        _unitOfWork = unitOfWork;
    }

    public async Task<UserDetailDto> GetMyProfileAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        return await _userRepo.GetUserDetailAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hồ sơ người dùng.");
    }

    public async Task<UserDetailDto> UpdateMyProfileAsync(
        Guid userId,
        UpdateMyProfileRequest request,
        CancellationToken cancellationToken = default)
    {
        var user = await _userRepo.GetActiveUserByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hồ sơ người dùng.");

        if (request.AvatarUrl is not null)
        {
            var trimmedAvatar = request.AvatarUrl.Trim();
            if (trimmedAvatar.Length == 0)
            {
                user.AvatarUrl = null;
            }
            else
            {
                ValidateAvatarPath(userId, trimmedAvatar);
                user.AvatarUrl = trimmedAvatar;
            }
        }

        if (request.Phone is not null)
        {
            var trimmedPhone = request.Phone.Trim();
            if (trimmedPhone.Length == 0)
            {
                user.Phone = null;
            }
            else
            {
                var digitCount = trimmedPhone.Count(char.IsDigit);
                if (!PhoneRegex().IsMatch(trimmedPhone) || digitCount is < 8 or > 15)
                {
                    throw new BadRequestException("Số điện thoại không đúng định dạng (8-15 chữ số).");
                }
                user.Phone = trimmedPhone;
            }
        }

        if (request.Address is not null)
        {
            var trimmedAddr = request.Address.Trim();
            if (trimmedAddr.Length > 500)
            {
                throw new BadRequestException("Địa chỉ không được vượt quá 500 ký tự.");
            }
            user.Address = trimmedAddr.Length == 0 ? null : trimmedAddr;
        }

        _unitOfWork.Repository<Domain.Entities.User>().Update(user);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return await _userRepo.GetUserDetailAsync(userId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hồ sơ người dùng.");
    }

    public async Task<SocialWorkSummaryDto> GetMySocialWorkSummaryAsync(
        Guid userId,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 100);

        var (totalDays, totalCount, rawItems) = await _userRepo.GetSocialWorkSummaryDataAsync(
            userId, safePage, safePageSize, cancellationToken);

        var historyItems = rawItems.Select(item =>
        {
            var statusUpper = item.RegistrationStatus?.Trim().ToUpperInvariant() ?? string.Empty;
            var (visualState, hasWarning) = statusUpper switch
            {
                "COMPLETED" => ("WIN_GREEN", false),
                "ABSENT" => ("LOSS_RED", true),
                _ => ("NEUTRAL", false)
            };

            return new SocialWorkHistoryItemDto(
                item.ActivityId,
                item.Title,
                item.StartTime,
                statusUpper,
                item.DaysAwarded,
                visualState,
                hasWarning);
        }).ToList();

        var pagedHistory = new PagedResult<SocialWorkHistoryItemDto>(
            historyItems, safePage, safePageSize, totalCount);

        return new SocialWorkSummaryDto(
            totalDays,
            DefaultTargetSocialWorkDays,
            totalDays >= DefaultTargetSocialWorkDays,
            pagedHistory);
    }

    private static void ValidateAvatarPath(Guid userId, string avatarPath)
    {
        if (avatarPath.Length > 500 ||
            avatarPath.Contains("..", StringComparison.Ordinal) ||
            avatarPath.Contains('\\') ||
            avatarPath.StartsWith('/') ||
            avatarPath.Contains("://", StringComparison.Ordinal))
        {
            throw new BadRequestException("Đường dẫn ảnh đại diện không hợp lệ.");
        }

        var expectedPrefix = $"avatars/{userId:D}/";
        if (!avatarPath.StartsWith(expectedPrefix, StringComparison.OrdinalIgnoreCase) ||
            avatarPath.Length <= expectedPrefix.Length)
        {
            throw new BadRequestException($"Ảnh đại diện phải thuộc thư mục '{expectedPrefix}'.");
        }
    }

    [GeneratedRegex(@"^\+?[0-9\s\-]{8,15}$")]
    private static partial Regex PhoneRegex();
}
