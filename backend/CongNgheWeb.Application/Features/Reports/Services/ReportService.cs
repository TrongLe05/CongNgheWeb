using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Reports.DTOs;

namespace CongNgheWeb.Application.Features.Reports.Services;

public sealed class ReportService : IReportService
{
    private readonly IReportRepository _reportRepository;
    private readonly ISocialWorkReportExporter _exporter;
    private readonly ICurrentUserService _currentUser;

    public ReportService(
        IReportRepository reportRepository,
        ISocialWorkReportExporter exporter,
        ICurrentUserService currentUser)
    {
        _reportRepository = reportRepository;
        _exporter = exporter;
        _currentUser = currentUser;
    }

    public async Task<DashboardReportDto> GetDashboardAsync(
        Guid? semesterId,
        Guid? facultyId,
        CancellationToken cancellationToken = default)
    {
        var scope = ResolveScope(facultyId);
        return await _reportRepository.GetDashboardAsync(semesterId, scope, cancellationToken);
    }

    public async Task<PagedResult<SocialWorkStudentRowDto>> GetSocialWorkReportAsync(
        SocialWorkReportQuery query,
        CancellationToken cancellationToken = default)
    {
        var scope = ResolveScope(query.FacultyId);
        var normalizedPage = query.Page < 1 ? 1 : query.Page;
        var normalizedPageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;
        var normalizedStatus = NormalizeCompletionStatus(query.CompletionStatus);

        var normalizedQuery = query with
        {
            CompletionStatus = normalizedStatus,
            Page = normalizedPage,
            PageSize = normalizedPageSize
        };

        var (items, totalCount) = await _reportRepository.GetPagedSocialWorkAsync(
            normalizedQuery,
            scope,
            cancellationToken);

        return new PagedResult<SocialWorkStudentRowDto>(items, normalizedPage, normalizedPageSize, totalCount);
    }

    public async Task<ExportFileResult> ExportSocialWorkReportAsync(
        SocialWorkExportQuery query,
        CancellationToken cancellationToken = default)
    {
        var format = (query.Format ?? string.Empty).Trim().ToLowerInvariant();
        if (format is not ("xlsx" or "pdf"))
        {
            throw new BadRequestException("Định dạng xuất báo cáo chỉ hỗ trợ 'xlsx' hoặc 'pdf'.");
        }

        var scope = ResolveScope(query.FacultyId);
        var normalizedStatus = NormalizeCompletionStatus(query.CompletionStatus);

        var reportQuery = new SocialWorkReportQuery(
            FacultyId: query.FacultyId,
            ClassId: query.ClassId,
            SemesterId: query.SemesterId,
            CompletionStatus: normalizedStatus,
            Page: 1,
            PageSize: 10_000);

        var rows = await _reportRepository.GetAllSocialWorkRowsAsync(reportQuery, scope, cancellationToken);
        var title = "BÁO CÁO TỔNG HỢP NGÀY CÔNG TÁC XÃ HỘI SINH VIÊN";

        return format == "xlsx"
            ? _exporter.ExportExcel(rows, title)
            : _exporter.ExportPdf(rows, title);
    }

    private ReportScope ResolveScope(Guid? requestedFacultyId)
    {
        var userId = _currentUser.UserId
            ?? throw new UnauthorizedException("Token xác thực không hợp lệ.");

        if (_currentUser.IsSchoolWideAdmin)
        {
            return requestedFacultyId.HasValue
                ? new ReportScope(false, [requestedFacultyId.Value], null)
                : new ReportScope(true, [], null);
        }

        if (_currentUser.FacultyScopes.Count > 0)
        {
            if (requestedFacultyId.HasValue)
            {
                if (!_currentUser.CanManageFaculty(requestedFacultyId.Value))
                {
                    throw new ForbiddenException("Bạn không có quyền xem hoặc xuất báo cáo của Khoa ngoài phạm vi phụ trách.");
                }

                return new ReportScope(false, [requestedFacultyId.Value], null);
            }

            return new ReportScope(false, _currentUser.FacultyScopes.ToList(), null);
        }

        // External Organizer: strictly scoped to own created activities
        if (requestedFacultyId.HasValue)
        {
            throw new ForbiddenException("Ban tổ chức đơn vị bên ngoài không được lọc báo cáo theo Khoa.");
        }

        return new ReportScope(false, [], userId);
    }

    private static string NormalizeCompletionStatus(string? status)
    {
        var value = (status ?? "ALL").Trim().ToUpperInvariant();
        return value is "COMPLETED" or "INCOMPLETE" ? value : "ALL";
    }
}
