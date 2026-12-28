using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Reports.DTOs;
using CongNgheWeb.Application.Features.Reports.Services;
using CongNgheWeb.Infrastructure.ImportExport;
using Moq;

namespace CongNgheWeb.UnitTest.Reports;

public sealed class ReportServiceTests
{
    private readonly Mock<IReportRepository> _repoMock = new();
    private readonly Mock<ICurrentUserService> _currentUserMock = new();
    private readonly SocialWorkReportExporter _exporter = new();
    private readonly ReportService _sut;

    public ReportServiceTests()
    {
        _sut = new ReportService(_repoMock.Object, _exporter, _currentUserMock.Object);
    }

    [Fact]
    public async Task ExportSocialWorkReportAsync_FacultyAStaffRequestsFacultyB_ThrowsForbiddenException()
    {
        var facultyA = Guid.NewGuid();
        var facultyB = Guid.NewGuid();

        _currentUserMock.Setup(u => u.UserId).Returns(Guid.NewGuid());
        _currentUserMock.Setup(u => u.IsSchoolWideAdmin).Returns(false);
        _currentUserMock.Setup(u => u.FacultyScopes).Returns(new HashSet<Guid> { facultyA });
        _currentUserMock.Setup(u => u.CanManageFaculty(facultyB)).Returns(false);

        await Assert.ThrowsAsync<ForbiddenException>(() =>
            _sut.ExportSocialWorkReportAsync(new SocialWorkExportQuery("xlsx", facultyB, null, null, null)));
    }

    [Fact]
    public async Task ExportSocialWorkReportAsync_InvalidFormat_ThrowsBadRequestException()
    {
        _currentUserMock.Setup(u => u.UserId).Returns(Guid.NewGuid());
        _currentUserMock.Setup(u => u.IsSchoolWideAdmin).Returns(true);
        _currentUserMock.Setup(u => u.FacultyScopes).Returns(new HashSet<Guid>());

        await Assert.ThrowsAsync<BadRequestException>(() =>
            _sut.ExportSocialWorkReportAsync(new SocialWorkExportQuery("doc", null, null, null, null)));
    }

    [Fact]
    public async Task GetDashboardAsync_ExternalOrganizer_RestrictsScopeToCreatedByUserId()
    {
        var externalUserId = Guid.NewGuid();
        ReportScope? capturedScope = null;

        _currentUserMock.Setup(u => u.UserId).Returns(externalUserId);
        _currentUserMock.Setup(u => u.IsSchoolWideAdmin).Returns(false);
        _currentUserMock.Setup(u => u.FacultyScopes).Returns(new HashSet<Guid>());

        _repoMock.Setup(r => r.GetDashboardAsync(null, It.IsAny<ReportScope>(), It.IsAny<CancellationToken>()))
            .Callback<Guid?, ReportScope, CancellationToken>((_, scope, _) => capturedScope = scope)
            .ReturnsAsync(new DashboardReportDto(10, 2, 85.0m, 4, 6, []));

        var result = await _sut.GetDashboardAsync(null, null);

        Assert.NotNull(capturedScope);
        Assert.Equal(externalUserId, capturedScope!.CreatedByOnly);
        Assert.Empty(capturedScope.AllowedFacultyIds);
        Assert.Equal(10, result.TotalStudents);
    }

    [Fact]
    public async Task ExportSocialWorkReportAsync_XlsxAndPdfWithVietnameseNames_ProducesValidFiles()
    {
        _currentUserMock.Setup(u => u.UserId).Returns(Guid.NewGuid());
        _currentUserMock.Setup(u => u.IsSchoolWideAdmin).Returns(true);
        _currentUserMock.Setup(u => u.FacultyScopes).Returns(new HashSet<Guid>());

        var rows = new List<SocialWorkStudentRowDto>
        {
            new(Guid.NewGuid(), "0021410001", "Nguyễn Thị Minh Thư", "DHCNTT21A", "Khoa Công nghệ thông tin", 3.0m, 8.5m, 8.0m, true, 0),
            new(Guid.NewGuid(), "0021410002", "Trần Quốc Bảo", "DHCNTT21A", "Khoa Công nghệ thông tin", 0.0m, 0.0m, 8.0m, false, 1)
        };

        _repoMock.Setup(r => r.GetAllSocialWorkRowsAsync(It.IsAny<SocialWorkReportQuery>(), It.IsAny<ReportScope>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(rows);

        var xlsx = await _sut.ExportSocialWorkReportAsync(new SocialWorkExportQuery("xlsx", null, null, null, null));
        Assert.Equal("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xlsx.ContentType);
        Assert.EndsWith(".xlsx", xlsx.FileName);
        // XLSX is a ZIP archive starting with 'PK' (0x50, 0x4B)
        Assert.True(xlsx.Content.Length > 100);
        Assert.Equal((byte)'P', xlsx.Content[0]);
        Assert.Equal((byte)'K', xlsx.Content[1]);

        var pdf = await _sut.ExportSocialWorkReportAsync(new SocialWorkExportQuery("pdf", null, null, null, null));
        Assert.Equal("application/pdf", pdf.ContentType);
        Assert.EndsWith(".pdf", pdf.FileName);
        // PDF starts with '%PDF'
        Assert.True(pdf.Content.Length > 100);
        Assert.Equal((byte)'%', pdf.Content[0]);
        Assert.Equal((byte)'P', pdf.Content[1]);
        Assert.Equal((byte)'D', pdf.Content[2]);
        Assert.Equal((byte)'F', pdf.Content[3]);
    }
}
