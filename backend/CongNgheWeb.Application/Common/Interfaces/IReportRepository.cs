using CongNgheWeb.Application.Features.Reports.DTOs;

namespace CongNgheWeb.Application.Common.Interfaces;

public interface IReportRepository
{
    Task<DashboardReportDto> GetDashboardAsync(
        Guid? semesterId,
        ReportScope scope,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<SocialWorkStudentRowDto> Items, int TotalCount)> GetPagedSocialWorkAsync(
        SocialWorkReportQuery query,
        ReportScope scope,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<SocialWorkStudentRowDto>> GetAllSocialWorkRowsAsync(
        SocialWorkReportQuery query,
        ReportScope scope,
        CancellationToken cancellationToken = default);
}

public interface ISocialWorkReportExporter
{
    ExportFileResult ExportExcel(IReadOnlyList<SocialWorkStudentRowDto> rows, string title);
    ExportFileResult ExportPdf(IReadOnlyList<SocialWorkStudentRowDto> rows, string title);
}
