using ClosedXML.Excel;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Registrations.DTOs;

namespace CongNgheWeb.Infrastructure.Services;

public sealed class RegistrationExcelExporter : IRegistrationExcelExporter
{
    public byte[] ExportRegistrations(string activityTitle, IReadOnlyList<RegistrationListItemDto> registrations)
    {
        using var workbook = new XLWorkbook();
        var worksheet = workbook.Worksheets.Add("DanhSachDangKy");

        worksheet.Cell(1, 1).Value = $"DANH SÁCH ĐĂNG KÝ HOẠT ĐỘNG: {activityTitle}";
        worksheet.Range(1, 1, 1, 9).Merge().Style.Font.SetBold(true).Font.SetFontSize(13);

        var headers = new[]
        {
            "STT", "MSSV", "Họ và tên", "Email", "Lớp", "Khoa",
            "Loại đăng ký", "Trạng thái", "Thời gian đăng ký (UTC)"
        };

        for (var i = 0; i < headers.Length; i++)
        {
            var cell = worksheet.Cell(3, i + 1);
            cell.Value = headers[i];
            cell.Style.Font.SetBold(true);
            cell.Style.Fill.SetBackgroundColor(XLColor.LightGray);
        }

        for (var i = 0; i < registrations.Count; i++)
        {
            var item = registrations[i];
            var row = i + 4;
            worksheet.Cell(row, 1).Value = i + 1;
            worksheet.Cell(row, 2).Value = item.StudentCode ?? string.Empty;
            worksheet.Cell(row, 3).Value = item.FullName;
            worksheet.Cell(row, 4).Value = item.Email;
            worksheet.Cell(row, 5).Value = item.ClassName ?? string.Empty;
            worksheet.Cell(row, 6).Value = item.FacultyName ?? string.Empty;
            worksheet.Cell(row, 7).Value = item.RegistrationType;
            worksheet.Cell(row, 8).Value = item.Status;
            worksheet.Cell(row, 9).Value = item.RegisteredAt.UtcDateTime.ToString("yyyy-MM-dd HH:mm:ss");
        }

        worksheet.Columns().AdjustToContents();

        using var ms = new MemoryStream();
        workbook.SaveAs(ms);
        return ms.ToArray();
    }
}
