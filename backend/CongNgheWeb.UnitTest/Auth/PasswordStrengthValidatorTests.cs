using CongNgheWeb.Infrastructure.Security;

namespace CongNgheWeb.UnitTest.Auth;

public class PasswordStrengthValidatorTests
{
    private readonly PasswordStrengthValidator _validator = new();

    [Theory]
    [InlineData("Ab1@")] // too short
    [InlineData("12345678")] // missing upper, lower, special
    [InlineData("abcdefgh1@")] // missing upper
    [InlineData("ABCDEFGH1@")] // missing lower
    [InlineData("Abcdefgh@")] // missing digit
    [InlineData("Abcdefgh1")] // missing special
    [InlineData("")]
    public void Validate_WeakPassword_ReturnsInvalid(string password)
    {
        var (isValid, error) = _validator.Validate(password);

        Assert.False(isValid);
        Assert.False(string.IsNullOrWhiteSpace(error));
    }

    [Theory]
    [InlineData("Abc@12345")]
    [InlineData("NewStrong@Password1")]
    [InlineData("0023412345@Cnkt")]
    public void Validate_StrongPassword_ReturnsValid(string password)
    {
        var (isValid, error) = _validator.Validate(password);

        Assert.True(isValid);
        Assert.Null(error);
    }
}
