using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using CongNgheWeb.Application.Common.Interfaces;
using Microsoft.Extensions.Options;

namespace CongNgheWeb.Infrastructure.Storage;

public sealed class SupabaseStorageOptions
{
    public const string SectionName = "Supabase";
    public string Url { get; set; } = string.Empty;
    public string ServiceRoleKey { get; set; } = string.Empty;
    public string StorageBucket { get; set; } = "ctxh-storage";
}

public sealed class SupabaseStorageService : IFileStorageService
{
    private readonly HttpClient _httpClient;
    private readonly SupabaseStorageOptions _options;

    public SupabaseStorageService(HttpClient httpClient, IOptions<SupabaseStorageOptions> options)
    {
        _httpClient = httpClient;
        _options = options.Value;
    }

    public async Task<FileUploadResult> UploadAsync(
        Stream file,
        string folder,
        string fileName,
        string contentType,
        CancellationToken cancellationToken = default)
    {
        if (file is null || !file.CanRead)
            throw new ArgumentException("Luồng dữ liệu tệp không hợp lệ.");

        // Read bounded bytes into a seekable buffer first (prevents OOM & non-seekable corruption)
        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        long totalRead = 0;
        int read;
        while ((read = await file.ReadAsync(chunk, cancellationToken)) > 0)
        {
            totalRead += read;
            if (totalRead > FileUploadValidator.MaxFileSizeBytes)
                throw new ArgumentException("Dung lượng tệp vượt quá giới hạn tối đa 5MB.");
            buffer.Write(chunk, 0, read);
        }

        buffer.Position = 0;
        var validation = FileUploadValidator.Validate(buffer, folder, fileName, contentType);
        if (!validation.IsValid)
            throw new ArgumentException(validation.ErrorMessage);

        EnsureConfigured();

        var ext = FileUploadValidator.GetExtensionForMimeType(contentType);
        var safeFileName = $"{Guid.NewGuid():N}{ext}";
        var objectPath = $"{folder.Trim('/')}/{safeFileName}";

        var baseUrl = _options.Url.TrimEnd('/');
        var requestUri = $"{baseUrl}/storage/v1/object/{_options.StorageBucket}/{objectPath}";

        using var request = new HttpRequestMessage(HttpMethod.Post, requestUri);
        request.Headers.Add("apikey", _options.ServiceRoleKey);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ServiceRoleKey);
        request.Headers.Add("x-upsert", "false");

        var content = new ByteArrayContent(buffer.ToArray());
        content.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        request.Content = content;

        using var response = await _httpClient.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            var err = await response.Content.ReadAsStringAsync(cancellationToken);
            throw new InvalidOperationException($"Supabase Storage upload failed ({(int)response.StatusCode}): {err}");
        }

        return new FileUploadResult(_options.StorageBucket, objectPath, contentType, buffer.Length);
    }

    public async Task<string> CreateSignedUrlAsync(
        string objectPath,
        int expiresInSeconds = 300,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(objectPath) || objectPath.Contains("..", StringComparison.Ordinal) || objectPath.Contains('\\'))
            throw new ArgumentException("Đường dẫn tệp không hợp lệ.");

        EnsureConfigured();

        var cleanPath = objectPath.TrimStart('/');
        var baseUrl = _options.Url.TrimEnd('/');
        var requestUri = $"{baseUrl}/storage/v1/object/sign/{_options.StorageBucket}/{cleanPath}";

        using var request = new HttpRequestMessage(HttpMethod.Post, requestUri);
        request.Headers.Add("apikey", _options.ServiceRoleKey);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ServiceRoleKey);
        request.Content = JsonContent.Create(new { expiresIn = expiresInSeconds });

        using var response = await _httpClient.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            var err = await response.Content.ReadAsStringAsync(cancellationToken);
            throw new InvalidOperationException($"Supabase Storage sign URL failed ({(int)response.StatusCode}): {err}");
        }

        var json = await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken: cancellationToken);
        var signedPath = json.GetProperty("signedURL").GetString()
            ?? throw new InvalidOperationException("Supabase Storage did not return signedURL.");

        return signedPath.StartsWith("http", StringComparison.OrdinalIgnoreCase)
            ? signedPath
            : $"{baseUrl}/storage/v1{signedPath}";
    }

    private void EnsureConfigured()
    {
        if (string.IsNullOrWhiteSpace(_options.Url) || string.IsNullOrWhiteSpace(_options.ServiceRoleKey))
            throw new InvalidOperationException("Supabase Storage is not configured (Supabase:Url / Supabase:ServiceRoleKey).");
    }
}
