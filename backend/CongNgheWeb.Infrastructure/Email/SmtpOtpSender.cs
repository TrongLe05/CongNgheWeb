using CongNgheWeb.Application.Common.Interfaces;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MimeKit;

namespace CongNgheWeb.Infrastructure.Email;

public sealed class SmtpOptions
{
    public const string SectionName = "Smtp";
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 587;
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string FromEmail { get; set; } = "no-reply@dthu.edu.vn";
    public string FromName { get; set; } = "Hệ thống Quản lý Hoạt động CTXH";
    public bool UseSsl { get; set; }
}

public sealed class SmtpOtpSender : IEmailOtpSender
{
    private readonly SmtpOptions _options;
    private readonly ILogger<SmtpOtpSender> _logger;

    public SmtpOtpSender(
        IOptions<SmtpOptions> options,
        ILogger<SmtpOtpSender> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public async Task SendPasswordResetOtpAsync(
        string recipientEmail,
        string fullName,
        string otpCode,
        int expiresMinutes,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_options.Host))
        {
            var env = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT");
            if (!string.Equals(env, "Development", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException("Dịch vụ gửi email SMTP chưa được cấu hình (Smtp:Host).");
            }

            _logger.LogWarning(
                "SMTP Host is not configured in Development. Skipping live email delivery for OTP to {RecipientEmail}.",
                recipientEmail);
            return;
        }

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(_options.FromName, _options.FromEmail));
        message.To.Add(new MailboxAddress(fullName, recipientEmail));
        message.Subject = "[CTXH] Mã OTP đặt lại mật khẩu";

        message.Body = new TextPart("plain")
        {
            Text =
                $"Xin chào {fullName},\n\n" +
                $"Mã OTP đặt lại mật khẩu của bạn là: {otpCode}\n" +
                $"Mã có hiệu lực trong vòng {expiresMinutes} phút và chỉ sử dụng một lần.\n\n" +
                "Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này."
        };

        using var client = new SmtpClient();
        var secureSocketOption = _options.UseSsl
            ? SecureSocketOptions.SslOnConnect
            : SecureSocketOptions.StartTls;

        await client.ConnectAsync(_options.Host, _options.Port, secureSocketOption, cancellationToken);

        if (!string.IsNullOrWhiteSpace(_options.Username))
        {
            await client.AuthenticateAsync(_options.Username, _options.Password, cancellationToken);
        }

        await client.SendAsync(new SendRequest(message), cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }
}
