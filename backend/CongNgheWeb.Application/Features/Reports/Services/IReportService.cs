using CongNgheWeb.Application.Common.Models;
using CongNgheWeb.Application.Features.Reports.DTOs;

namespace CongNgheWeb.Application.Features.Reports.Services;

public interface IReportService
{
    Task<DashboardReportDto> GetDashboardAsync(
        Guid? semesterId,
        Guid? facultyId,
        CancellationToken cancellationToken = default);

    Task<PagedResult<SocialWorkStudentRowDto>> GetSocialWorkReportAsync(
        SocialWorkReportQuery query,
        CancellationToken cancellationToken = default);

    Task<ExportFileResult> ExportSocialWorkReportAsync(
        SocialWorkExportQuery query,
        CancellationToken cancellationToken = default);
}
