namespace CongNgheWeb.Application.Common.Interfaces;

public sealed record FileUploadResult(
    string Bucket,
    string ObjectPath,
    string ContentType,
    long SizeBytes);

public interface IFileStorageService
{
    Task<FileUploadResult> UploadAsync(
        Stream file,
        string folder,
        string fileName,
        string contentType,
        CancellationToken cancellationToken = default);

    Task<string> CreateSignedUrlAsync(
        string objectPath,
        int expiresInSeconds = 300,
        CancellationToken cancellationToken = default);
}
