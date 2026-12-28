using System.Globalization;
using ClosedXML.Excel;
using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Common.Interfaces;
using CongNgheWeb.Application.Features.Users.DTOs;
using CsvHelper;
using CsvHelper.Configuration;

namespace CongNgheWeb.Infrastructure.ImportExport;

public sealed class StudentImportParser : IStudentImportParser
{
    private static readonly string[] RequiredColumns = ["StudentCode", "FullName", "Email"];
    private static readonly string[] TemplateColumns = ["StudentCode", "FullName", "Email", "Phone", "Address"];

    public IReadOnlyList<StudentImportRow> Parse(Stream stream, string fileName)
    {
        var ext = Path.GetExtension(fileName ?? string.Empty).ToLowerInvariant();
        return ext switch
        {
            ".xlsx" => ParseXlsx(stream),
            ".csv" => ParseCsv(stream),
            _ => throw new BadRequestException("Định dạng file không hợp lệ. Chỉ hỗ trợ file .xlsx hoặc .csv.")
        };
    }

    public byte[] GenerateTemplateXlsx()
    {
        using var workbook = new XLWorkbook();
        var sheet = workbook.Worksheets.Add("Students");

        for (var i = 0; i < TemplateColumns.Length; i++)
        {
            var cell = sheet.Cell(1, i + 1);
            cell.Value = TemplateColumns[i];
            cell.Style.Font.Bold = true;
        }

        // Sample guidance row
        sheet.Cell(2, 1).Value = "0023412345";
        sheet.Cell(2, 2).Value = "Nguyễn Văn A";
        sheet.Cell(2, 3).Value = "sv0023412345@dthu.edu.vn";
        sheet.Cell(2, 4).Value = "0912345678";
        sheet.Cell(2, 5).Value = "Cao Lãnh, Đồng Tháp";

        sheet.Columns().AdjustToContents();

        using var ms = new MemoryStream();
        workbook.SaveAs(ms);
        return ms.ToArray();
    }

    private static IReadOnlyList<StudentImportRow> ParseXlsx(Stream stream)
    {
        try
        {
            using var workbook = new XLWorkbook(stream);
            var worksheet = workbook.Worksheets.FirstOrDefault()
                ?? throw new BadRequestException("File Excel không có trang tính (sheet) nào.");

            var headerRow = worksheet.FirstRowUsed()
                ?? throw new BadRequestException("File Excel rỗng, không tìm thấy dòng tiêu đề.");

            var headerMap = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
            foreach (var cell in headerRow.CellsUsed())
            {
                var header = cell.GetString().Trim();
                if (!string.IsNullOrWhiteSpace(header) && !headerMap.ContainsKey(header))
                {
                    headerMap[header] = cell.Address.ColumnNumber;
                }
            }

            ValidateRequiredHeaders(headerMap.Keys);

            var rows = new List<StudentImportRow>();
            var lastRow = worksheet.LastRowUsed()?.RowNumber() ?? headerRow.RowNumber();

            for (var r = headerRow.RowNumber() + 1; r <= lastRow; r++)
            {
                var row = worksheet.Row(r);
                var studentCode = ReadCell(row, headerMap, "StudentCode");
                var fullName = ReadCell(row, headerMap, "FullName");
                var email = ReadCell(row, headerMap, "Email");
                var phone = ReadCell(row, headerMap, "Phone");
                var address = ReadCell(row, headerMap, "Address");

                if (string.IsNullOrWhiteSpace(studentCode) &&
                    string.IsNullOrWhiteSpace(fullName) &&
                    string.IsNullOrWhiteSpace(email))
                {
                    continue;
                }

                rows.Add(new StudentImportRow(
                    r,
                    studentCode,
                    fullName,
                    email,
                    string.IsNullOrWhiteSpace(phone) ? null : phone,
                    string.IsNullOrWhiteSpace(address) ? null : address));
            }

            return rows;
        }
        catch (BadRequestException)
        {
            throw;
        }
        catch (Exception)
        {
            throw new BadRequestException("Không thể đọc file Excel (.xlsx). Vui lòng kiểm tra lại định dạng file.");
        }
    }

    private static IReadOnlyList<StudentImportRow> ParseCsv(Stream stream)
    {
        try
        {
            using var reader = new StreamReader(stream, leaveOpen: true);
            var config = new CsvConfiguration(CultureInfo.InvariantCulture)
            {
                PrepareHeaderForMatch = args => args.Header?.Trim() ?? string.Empty,
                TrimOptions = TrimOptions.Trim,
                MissingFieldFound = null,
                BadDataFound = null
            };
            using var csv = new CsvReader(reader, config);

            if (!csv.Read() || !csv.ReadHeader() || csv.HeaderRecord is null)
            {
                throw new BadRequestException("File CSV rỗng, không tìm thấy dòng tiêu đề.");
            }

            ValidateRequiredHeaders(csv.HeaderRecord);

            var rows = new List<StudentImportRow>();
            var rowNumber = 1;
            while (csv.Read())
            {
                rowNumber++;
                var studentCode = (csv.GetField("StudentCode") ?? string.Empty).Trim();
                var fullName = (csv.GetField("FullName") ?? string.Empty).Trim();
                var email = (csv.GetField("Email") ?? string.Empty).Trim();
                var phone = csv.TryGetField("Phone", out string? p) ? p?.Trim() : null;
                var address = csv.TryGetField("Address", out string? a) ? a?.Trim() : null;

                if (string.IsNullOrWhiteSpace(studentCode) &&
                    string.IsNullOrWhiteSpace(fullName) &&
                    string.IsNullOrWhiteSpace(email))
                {
                    continue;
                }

                rows.Add(new StudentImportRow(
                    rowNumber,
                    studentCode,
                    fullName,
                    email,
                    string.IsNullOrWhiteSpace(phone) ? null : phone,
                    string.IsNullOrWhiteSpace(address) ? null : address));
            }

            return rows;
        }
        catch (BadRequestException)
        {
            throw;
        }
        catch (Exception)
        {
            throw new BadRequestException("Không thể đọc file CSV. Vui lòng kiểm tra lại định dạng file.");
        }
    }

    private static void ValidateRequiredHeaders(IEnumerable<string> headers)
    {
        var headerSet = new HashSet<string>(headers.Select(h => h.Trim()), StringComparer.OrdinalIgnoreCase);
        var missing = RequiredColumns.Where(c => !headerSet.Contains(c)).ToList();
        if (missing.Count > 0)
        {
            throw new BadRequestException($"File import thiếu cột bắt buộc: {string.Join(", ", missing)}.");
        }
    }

    private static string ReadCell(IXLRow row, Dictionary<string, int> headerMap, string colName)
    {
        return headerMap.TryGetValue(colName, out var colIndex)
            ? row.Cell(colIndex).GetString().Trim()
            : string.Empty;
    }
}
