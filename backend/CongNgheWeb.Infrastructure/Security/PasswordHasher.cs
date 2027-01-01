using CongNgheWeb.Application.Common.Interfaces;

namespace CongNgheWeb.Infrastructure.Security;

public sealed class PasswordHasher : IPasswordHasher
{
    public string Hash(string plainText)
        => BCrypt.Net.BCrypt.HashPassword(plainText);

    public bool Verify(string plainText, string hash)
    {
        if (string.IsNullOrEmpty(plainText) || string.IsNullOrEmpty(hash))
        {
            return false;
        }

        try
        {
            return BCrypt.Net.BCrypt.Verify(plainText, hash);
        }
        catch
        {
            return false;
        }
    }
}
