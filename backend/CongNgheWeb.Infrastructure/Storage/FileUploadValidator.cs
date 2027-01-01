namespace CongNgheWeb.Infrastructure.Storage;

public sealed record FileValidationResult(bool IsValid, string? ErrorMessage = null)
{
    public static FileValidationResult Success() => new(true);
    public static FileValidationResult Failure(string errorMessage) => new(false, errorMessage);
}

public static class FileUploadValidator
{
    public const long MaxFileSizeBytes = 5 * 1024 * 1024; // 5MB

    private static readonly HashSet<string> AllowedRootFolders = new(StringComparer.Ordinal)
    {
        "avatars",
        "covers",
        "evidences"
    };

    private static readonly HashSet<string> AllowedImageMimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg",
        "image/png",
        "image/webp"
    };

    public static FileValidationResult Validate(Stream stream, string folder, string fileName, string contentType)
    {
        if (string.IsNullOrWhiteSpace(folder))
            return FileValidationResult.Failure("Thư mục lưu trữ không được để trống.");

        if (folder.Contains("..", StringComparison.Ordinal) || folder.Contains('\\') || folder.StartsWith('/') || folder.EndsWith('/'))
            return FileValidationResult.Failure("Đường dẫn thư mục không hợp lệ (chặn path traversal).");

        var segments = folder.Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (segments.Length == 0 || !AllowedRootFolders.Contains(segments[0]))
            return FileValidationResult.Failure("Thư mục lưu trữ chỉ chấp nhận avatars, covers hoặc evidences.");

        if (segments.Any(s => s is "." or ".." || s.Any(c => !char.IsLetterOrDigit(c) && c is not '-' and not '_')))
            return FileValidationResult.Failure("Đường dẫn thư mục chứa ký tự không hợp lệ.");

        if (string.IsNullOrWhiteSpace(fileName) ||
            fileName.Contains("..", StringComparison.Ordinal) ||
            fileName.Contains('/') ||
            fileName.Contains('\\'))
            return FileValidationResult.Failure("Tên tệp không hợp lệ (chặn path traversal).");

        if (stream is null || !stream.CanRead)
            return FileValidationResult.Failure("Luồng dữ liệu tệp không hợp lệ.");

        if (stream.CanSeek)
        {
            if (stream.Length <= 0)
                return FileValidationResult.Failure("Tệp tải lên không được rỗng.");

            if (stream.Length > MaxFileSizeBytes)
                return FileValidationResult.Failure("Dung lượng tệp vượt quá giới hạn tối đa 5MB.");
        }

        var normalizedMime = (contentType ?? string.Empty).Trim().ToLowerInvariant();
        var rootFolder = segments[0];

        if (normalizedMime == "application/pdf")
        {
            if (rootFolder != "evidences")
                return FileValidationResult.Failure("Tệp PDF chỉ được phép tải lên thư mục evidences.");
        }
        else if (!AllowedImageMimeTypes.Contains(normalizedMime))
        {
            return FileValidationResult.Failure("Định dạng tệp không được hỗ trợ. Chỉ chấp nhận JPEG, PNG, WEBP hoặc PDF (evidences).");
        }

        // Magic Bytes verification
        var originalPos = stream.CanSeek ? stream.Position : 0;
        Span<byte> header = stackalloc byte[12];
        var bytesRead = stream.ReadAtLeast(header, header.Length, throwOnEndOfStream: false);
        if (stream.CanSeek)
            stream.Position = originalPos;

        if (!MatchesMagicBytes(header[..bytesRead], normalizedMime))
            return FileValidationResult.Failure("Nội dung tệp không khớp với định dạng khai báo (Magic Bytes không hợp lệ).");

        return FileValidationResult.Success();
    }

    public static string GetExtensionForMimeType(string contentType)
    {
        return (contentType ?? string.Empty).Trim().ToLowerInvariant() switch
        {
            "image/jpeg" => ".jpg",
            "image/png" => ".png",
            "image/webp" => ".webp",
            "application/pdf" => ".pdf",
            _ => throw new ArgumentException("Định dạng tệp không được hỗ trợ.")
        };
    }

    private static bool MatchesMagicBytes(ReadOnlySpan<byte> header, string mimeType)
    {
        return mimeType switch
        {
            "image/png" => header.Length >= 8 &&
                           header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
                           header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A,
            "image/jpeg" => header.Length >= 3 &&
                            header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
            "image/webp" => header.Length >= 12 &&
                            header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46 &&
                            header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50,
            "application/pdf" => header.Length >= 5 &&
                                 header[0] == 0x25 && header[1] == 0x50 && header[2] == 0x44 && header[3] == 0x46 && header[4] == 0x2D,
            _ => false
        };
    }
}
