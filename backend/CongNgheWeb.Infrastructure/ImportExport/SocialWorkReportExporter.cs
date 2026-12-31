using System.Reflection;
using ClosedXML.Excel;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Reports.DTOs;
using QuestPDF.Drawing;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace CongNgheWeb.Infrastructure.ImportExport;

public sealed class SocialWorkReportExporter : ISocialWorkReportExporter
{
    private const string FontFamilyName = "DejaVu Sans";
    private static readonly object FontInitLock = new();
    private static bool _fontsRegistered;

    static SocialWorkReportExporter()
    {
        QuestPDF.Settings.License = LicenseType.Community;
        EnsureVietnameseFontsRegistered();
    }

    public ExportFileResult ExportExcel(IReadOnlyList<SocialWorkStudentRowDto> rows, string title)
    {
        var vnNow = ToVietnamTime(DateTimeOffset.UtcNow);

        using var workbook = new XLWorkbook();
        var ws = workbook.Worksheets.Add("BaoCaoCTXH");

        ws.Cell(1, 1).Value = SanitizeExcelCell(title);
        ws.Range(1, 1, 1, 9).Merge().Style.Font.SetBold().Font.SetFontSize(14);
        ws.Cell(2, 1).Value = $"Thời gian xuất (UTC+7): {vnNow:dd/MM/yyyy HH:mm}";
        ws.Range(2, 1, 2, 9).Merge().Style.Font.SetItalic().Font.SetFontSize(10);

        string[] headers =
        [
            "STT", "MSSV", "Họ và tên", "Lớp", "Khoa",
            "Ngày CTXH (Học kỳ)", "Tổng tích lũy", "Trạng thái (≥ 8.0)", "Cảnh báo vắng"
        ];

        for (var col = 0; col < headers.Length; col++)
        {
            var cell = ws.Cell(4, col + 1);
            cell.Value = headers[col];
            cell.Style.Font.SetBold();
            cell.Style.Fill.SetBackgroundColor(XLColor.FromHtml("#0D2D62"));
            cell.Style.Font.SetFontColor(XLColor.White);
            cell.Style.Alignment.SetHorizontal(XLAlignmentHorizontalValues.Center);
        }

        for (var i = 0; i < rows.Count; i++)
        {
            var r = rows[i];
            var rowIdx = i + 5;
            ws.Cell(rowIdx, 1).Value = i + 1;
            ws.Cell(rowIdx, 2).Value = SanitizeExcelCell(r.StudentCode);
            ws.Cell(rowIdx, 3).Value = SanitizeExcelCell(r.FullName);
            ws.Cell(rowIdx, 4).Value = SanitizeExcelCell(r.ClassName);
            ws.Cell(rowIdx, 5).Value = SanitizeExcelCell(r.FacultyName);
            ws.Cell(rowIdx, 6).Value = r.SemesterDays;
            ws.Cell(rowIdx, 7).Value = r.CumulativeTotalDays;
            ws.Cell(rowIdx, 8).Value = r.IsCompleted ? "Đạt" : "Chưa đạt";
            ws.Cell(rowIdx, 9).Value = r.AbsentWarningCount;
        }

        ws.Columns().AdjustToContents();

        using var stream = new MemoryStream();
        workbook.SaveAs(stream);

        var fileName = $"bao-cao-ctxh-{vnNow:yyyyMMdd-HHmm}.xlsx";
        return new ExportFileResult(
            stream.ToArray(),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            fileName);
    }

    public ExportFileResult ExportPdf(IReadOnlyList<SocialWorkStudentRowDto> rows, string title)
    {
        EnsureVietnameseFontsRegistered();
        var vnNow = ToVietnamTime(DateTimeOffset.UtcNow);
        var metCount = rows.Count(r => r.IsCompleted);

        var bytes = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(1.5f, Unit.Centimetre);
                page.DefaultTextStyle(x => x.FontFamily(FontFamilyName).FontSize(9));

                page.Header().Column(col =>
                {
                    col.Item().Text("TRƯỜNG ĐẠI HỌC ĐỒNG THÁP — HỆ THỐNG QUẢN LÝ CÔNG TÁC XÃ HỘI")
                        .SemiBold().FontSize(10).FontColor(Colors.Blue.Darken4);
                    col.Item().PaddingTop(2).Text(title).Bold().FontSize(13);
                    col.Item().PaddingBottom(8).Text($"Thời gian xuất (UTC+7): {vnNow:dd/MM/yyyy HH:mm}  |  Tổng SV: {rows.Count}  |  Đạt ≥ 8.0 ngày: {metCount}")
                        .FontSize(8.5f).FontColor(Colors.Grey.Darken2);
                });

                page.Content().Table(table =>
                {
                    table.ColumnsDefinition(columns =>
                    {
                        columns.ConstantColumn(28);
                        columns.ConstantColumn(75);
                        columns.RelativeColumn(2.2f);
                        columns.RelativeColumn(1.2f);
                        columns.RelativeColumn(1.8f);
                        columns.ConstantColumn(60);
                        columns.ConstantColumn(60);
                        columns.ConstantColumn(65);
                        columns.ConstantColumn(55);
                    });

                    table.Header(header =>
                    {
                        static IContainer HeaderCell(IContainer c) =>
                            c.Background("#0D2D62").Padding(5).AlignMiddle();

                        header.Cell().Element(HeaderCell).Text("STT").Bold().FontColor(Colors.White);
                        header.Cell().Element(HeaderCell).Text("MSSV").Bold().FontColor(Colors.White);
                        header.Cell().Element(HeaderCell).Text("Họ và tên").Bold().FontColor(Colors.White);
                        header.Cell().Element(HeaderCell).Text("Lớp").Bold().FontColor(Colors.White);
                        header.Cell().Element(HeaderCell).Text("Khoa").Bold().FontColor(Colors.White);
                        header.Cell().Element(HeaderCell).AlignRight().Text("Học kỳ").Bold().FontColor(Colors.White);
                        header.Cell().Element(HeaderCell).AlignRight().Text("Tích lũy").Bold().FontColor(Colors.White);
                        header.Cell().Element(HeaderCell).AlignCenter().Text("Trạng thái").Bold().FontColor(Colors.White);
                        header.Cell().Element(HeaderCell).AlignRight().Text("Vắng").Bold().FontColor(Colors.White);
                    });

                    for (var i = 0; i < rows.Count; i++)
                    {
                        var r = rows[i];
                        var bg = i % 2 == 0 ? Colors.White : Colors.Grey.Lighten4;
                        IContainer RowCell(IContainer c) =>
                            c.Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(4);

                        table.Cell().Element(RowCell).Text((i + 1).ToString());
                        table.Cell().Element(RowCell).Text(r.StudentCode);
                        table.Cell().Element(RowCell).Text(r.FullName);
                        table.Cell().Element(RowCell).Text(r.ClassName);
                        table.Cell().Element(RowCell).Text(r.FacultyName);
                        table.Cell().Element(RowCell).AlignRight().Text($"{r.SemesterDays:0.0}");
                        table.Cell().Element(RowCell).AlignRight().Text($"{r.CumulativeTotalDays:0.0}");
                        table.Cell().Element(RowCell).AlignCenter().Text(r.IsCompleted ? "Đạt" : "Chưa đạt");
                        table.Cell().Element(RowCell).AlignRight().Text(r.AbsentWarningCount.ToString());
                    }
                });

                page.Footer().AlignRight().Text(x =>
                {
                    x.Span("Trang ");
                    x.CurrentPageNumber();
                    x.Span(" / ");
                    x.TotalPages();
                });
            });
        }).GeneratePdf();

        var fileName = $"bao-cao-ctxh-{vnNow:yyyyMMdd-HHmm}.pdf";
        return new ExportFileResult(bytes, "application/pdf", fileName);
    }

    private static string SanitizeExcelCell(string? value)
    {
        if (string.IsNullOrEmpty(value))
        {
            return string.Empty;
        }

        return value[0] is '=' or '+' or '-' or '@' or '\t' or '\r'
            ? "'" + value
            : value;
    }

    private static DateTimeOffset ToVietnamTime(DateTimeOffset utc)
    {
        try
        {
            var tz = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");
            return TimeZoneInfo.ConvertTime(utc, tz);
        }
        catch
        {
            return utc.ToOffset(TimeSpan.FromHours(7));
        }
    }

    private static void EnsureVietnameseFontsRegistered()
    {
        if (_fontsRegistered) return;

        lock (FontInitLock)
        {
            if (_fontsRegistered) return;

            var assembly = Assembly.GetExecutingAssembly();
            foreach (var resourceName in assembly.GetManifestResourceNames()
                         .Where(n => n.EndsWith(".ttf", StringComparison.OrdinalIgnoreCase)))
            {
                using var stream = assembly.GetManifestResourceStream(resourceName);
                if (stream is not null)
                {
                    FontManager.RegisterFontFromStream(stream);
                }
            }

            _fontsRegistered = true;
        }
    }
}
