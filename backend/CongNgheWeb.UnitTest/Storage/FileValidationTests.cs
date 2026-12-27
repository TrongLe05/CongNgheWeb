using System.Net;
using System.Text;
using CongNgheWeb.Infrastructure.Storage;
using Microsoft.Extensions.Options;

namespace CongNgheWeb.UnitTest.Storage;

public class FileValidationTests
{
    private static readonly byte[] ValidPngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D];
    private static readonly byte[] ValidJpegBytes = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46];
    private static readonly byte[] ValidWebpBytes = [0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50];
    private static readonly byte[] ValidPdfBytes = "%PDF-1.7\n..."u8.ToArray();
    private static readonly byte[] ExeBytes = [0x4D, 0x5A, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00];

    [Theory]
    [InlineData("avatars", "avatar.png", "image/png")]
    [InlineData("covers", "cover.png", "image/png")]
    [InlineData("evidences", "proof.png", "image/png")]
    public void Validate_ValidPng_Succeeds(string folder, string fileName, string contentType)
    {
        using var stream = new MemoryStream(ValidPngBytes);
        var result = FileUploadValidator.Validate(stream, folder, fileName, contentType);
        Assert.True(result.IsValid, result.ErrorMessage);
    }

    [Fact]
    public void Validate_ValidJpegAndWebp_Succeeds()
    {
        using var jpegStream = new MemoryStream(ValidJpegBytes);
        Assert.True(FileUploadValidator.Validate(jpegStream, "avatars", "photo.jpg", "image/jpeg").IsValid);

        using var webpStream = new MemoryStream(ValidWebpBytes);
        Assert.True(FileUploadValidator.Validate(webpStream, "covers", "banner.webp", "image/webp").IsValid);
    }

    [Fact]
    public void Validate_PdfInEvidences_Succeeds_ButRejectedInAvatarsAndCovers()
    {
        using var evStream = new MemoryStream(ValidPdfBytes);
        Assert.True(FileUploadValidator.Validate(evStream, "evidences", "minhchung.pdf", "application/pdf").IsValid);

        using var avStream = new MemoryStream(ValidPdfBytes);
        var avResult = FileUploadValidator.Validate(avStream, "avatars", "doc.pdf", "application/pdf");
        Assert.False(avResult.IsValid);

        using var covStream = new MemoryStream(ValidPdfBytes);
        var covResult = FileUploadValidator.Validate(covStream, "covers", "doc.pdf", "application/pdf");
        Assert.False(covResult.IsValid);
    }

    [Fact]
    public void Validate_SpoofedExeAsPng_RejectsByMagicBytes()
    {
        using var stream = new MemoryStream(ExeBytes);
        var result = FileUploadValidator.Validate(stream, "avatars", "malware.png", "image/png");
        Assert.False(result.IsValid);
        Assert.Contains("Magic Bytes", result.ErrorMessage, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Validate_OversizedOrEmptyFile_Rejects()
    {
        using var emptyStream = new MemoryStream([]);
        Assert.False(FileUploadValidator.Validate(emptyStream, "avatars", "empty.png", "image/png").IsValid);

        var over5Mb = new byte[5 * 1024 * 1024 + 1];
        Array.Copy(ValidPngBytes, over5Mb, ValidPngBytes.Length);
        using var bigStream = new MemoryStream(over5Mb);
        var result = FileUploadValidator.Validate(bigStream, "avatars", "big.png", "image/png");
        Assert.False(result.IsValid);
        Assert.Contains("5MB", result.ErrorMessage, StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData("../evidences", "a.png")]
    [InlineData("avatars/../covers", "a.png")]
    [InlineData("unknown-folder", "a.png")]
    [InlineData("avatars", "../../evil.png")]
    [InlineData("avatars", "sub/evil.png")]
    [InlineData("avatars", "sub\\evil.png")]
    public void Validate_PathTraversalOrInvalidFolder_Rejects(string folder, string fileName)
    {
        using var stream = new MemoryStream(ValidPngBytes);
        var result = FileUploadValidator.Validate(stream, folder, fileName, "image/png");
        Assert.False(result.IsValid);
    }

    [Fact]
    public async Task SupabaseStorageService_UploadAndSign_CallsExpectedEndpoints()
    {
        var capturedRequests = new List<(HttpMethod Method, string Uri, bool HasApiKey, bool HasBearer)>();
        var handler = new StubHttpMessageHandler(req =>
        {
            capturedRequests.Add((
                req.Method,
                req.RequestUri!.ToString(),
                req.Headers.Contains("apikey"),
                req.Headers.Authorization?.Scheme == "Bearer"));

            if (req.RequestUri.AbsolutePath.Contains("/object/sign/"))
            {
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent("{\"signedURL\":\"/object/sign/ctxh-storage/avatars/test.png?token=abc\"}", Encoding.UTF8, "application/json")
                };
            }

            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("{\"Key\":\"ctxh-storage/avatars/test.png\"}", Encoding.UTF8, "application/json")
            };
        });

        using var httpClient = new HttpClient(handler);
        var options = Options.Create(new SupabaseStorageOptions
        {
            Url = "https://example.supabase.co",
            ServiceRoleKey = "test-service-role-key",
            StorageBucket = "ctxh-storage"
        });

        var service = new SupabaseStorageService(httpClient, options);

        using var pngStream = new MemoryStream(ValidPngBytes);
        var uploadResult = await service.UploadAsync(pngStream, "avatars", "test.png", "image/png");

        Assert.Equal("ctxh-storage", uploadResult.Bucket);
        Assert.StartsWith("avatars/", uploadResult.ObjectPath);
        Assert.EndsWith(".png", uploadResult.ObjectPath);

        var signedUrl = await service.CreateSignedUrlAsync(uploadResult.ObjectPath, 300);
        Assert.StartsWith("https://example.supabase.co/storage/v1/object/sign/", signedUrl);

        Assert.Equal(2, capturedRequests.Count);
        Assert.All(capturedRequests, r =>
        {
            Assert.True(r.HasApiKey);
            Assert.True(r.HasBearer);
        });
    }

    [Fact]
    public async Task SupabaseStorageService_UploadAsync_NonSeekableStreamPreservesAllBytes_AndDerivesExtFromMime()
    {
        byte[]? uploadedBytes = null;
        var handler = new StubHttpMessageHandler(req =>
        {
            uploadedBytes = req.Content!.ReadAsByteArrayAsync().GetAwaiter().GetResult();
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("{\"Key\":\"ctxh-storage/avatars/test.png\"}", Encoding.UTF8, "application/json")
            };
        });

        using var httpClient = new HttpClient(handler);
        var options = Options.Create(new SupabaseStorageOptions
        {
            Url = "https://example.supabase.co",
            ServiceRoleKey = "test-service-role-key",
            StorageBucket = "ctxh-storage"
        });

        var service = new SupabaseStorageService(httpClient, options);
        using var nonSeekable = new NonSeekableMemoryStream(ValidPngBytes);

        var result = await service.UploadAsync(nonSeekable, "avatars", "evil.html", "image/png");

        Assert.EndsWith(".png", result.ObjectPath);
        Assert.DoesNotContain(".html", result.ObjectPath);
        Assert.NotNull(uploadedBytes);
        Assert.Equal(ValidPngBytes, uploadedBytes);
    }

    private sealed class NonSeekableMemoryStream(byte[] data) : MemoryStream(data)
    {
        public override bool CanSeek => false;
        public override long Length => throw new NotSupportedException();
        public override long Position
        {
            get => throw new NotSupportedException();
            set => throw new NotSupportedException();
        }
    }

    private sealed class StubHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(responder(request));
    }
}
