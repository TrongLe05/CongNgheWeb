using System.Security.Cryptography;
using CongNgheWeb.Application.Common.Exceptions;

namespace CongNgheWeb.Application.Features.Users.Services;

public interface IDefaultPasswordGenerator
{
    string GenerateMssvAtFaculty(string studentCode, string facultyCode);
    string GenerateStrongRandom(int length = 12);
    string GenerateByMode(string passwordMode, string? studentCode, string? facultyCode);
}

public sealed class DefaultPasswordGenerator : IDefaultPasswordGenerator
{
    private const string Upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private const string Lower = "abcdefghijkmnopqrstuvwxyz";
    private const string Digits = "23456789";
    private const string Special = "@#$%^&*!";
    private static readonly string AllChars = Upper + Lower + Digits + Special;

    public string GenerateMssvAtFaculty(string studentCode, string facultyCode)
    {
        var mssv = studentCode?.Trim() ?? string.Empty;
        var faculty = facultyCode?.Trim() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(mssv))
        {
            throw new BadRequestException("Chế độ mật khẩu <MSSV>@<MãKhoa> yêu cầu phải có MSSV.");
        }

        if (string.IsNullOrWhiteSpace(faculty))
        {
            throw new BadRequestException("Chế độ mật khẩu <MSSV>@<MãKhoa> yêu cầu phải có mã Khoa.");
        }

        var normalizedFaculty = faculty.Length == 1
            ? char.ToUpperInvariant(faculty[0]).ToString()
            : char.ToUpperInvariant(faculty[0]) + faculty[1..].ToLowerInvariant();

        return $"{mssv}@{normalizedFaculty}";
    }

    public string GenerateStrongRandom(int length = 12)
    {
        var effectiveLength = Math.Max(8, length);
        var chars = new char[effectiveLength];

        chars[0] = PickChar(Upper);
        chars[1] = PickChar(Lower);
        chars[2] = PickChar(Digits);
        chars[3] = PickChar(Special);

        for (var i = 4; i < effectiveLength; i++)
        {
            chars[i] = PickChar(AllChars);
        }

        // Fisher-Yates shuffle using CSPRNG
        for (var i = effectiveLength - 1; i > 0; i--)
        {
            var j = RandomNumberGenerator.GetInt32(i + 1);
            (chars[i], chars[j]) = (chars[j], chars[i]);
        }

        return new string(chars);
    }

    public string GenerateByMode(string passwordMode, string? studentCode, string? facultyCode)
    {
        var mode = passwordMode?.Trim().ToUpperInvariant() ?? "RANDOM_STRONG";
        return mode switch
        {
            "MSSV_AT_FACULTY" => GenerateMssvAtFaculty(studentCode ?? string.Empty, facultyCode ?? string.Empty),
            "RANDOM_STRONG" => GenerateStrongRandom(12),
            _ => throw new BadRequestException("Chế độ mật khẩu không hợp lệ (chỉ hỗ trợ MSSV_AT_FACULTY hoặc RANDOM_STRONG).")
        };
    }

    private static char PickChar(string alphabet)
        => alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)];
}
