using CongNgheWeb.Application.Common.Exceptions;
using CongNgheWeb.Application.Features.Users.Services;
using CongNgheWeb.Infrastructure.Security;

namespace CongNgheWeb.UnitTest.Users;

public sealed class DefaultPasswordGeneratorTests
{
    private readonly DefaultPasswordGenerator _sut = new();
    private readonly PasswordStrengthValidator _strengthValidator = new();

    [Theory]
    [InlineData("0023412345", "CNKT", "0023412345@Cnkt")]
    [InlineData("0023412345", "cnkt", "0023412345@Cnkt")]
    [InlineData("0023412345", "Cnkt", "0023412345@Cnkt")]
    [InlineData("  0023412345 ", " cntt ", "0023412345@Cntt")]
    public void GenerateMssvAtFaculty_FormatsCapitalizedFirstLetterFacultyCode(
        string studentCode, string facultyCode, string expected)
    {
        var result = _sut.GenerateMssvAtFaculty(studentCode, facultyCode);
        Assert.Equal(expected, result);
    }

    [Fact]
    public void GenerateMssvAtFaculty_MissingStudentCodeOrFacultyCode_ThrowsBadRequest()
    {
        Assert.Throws<BadRequestException>(() => _sut.GenerateMssvAtFaculty("", "CNKT"));
        Assert.Throws<BadRequestException>(() => _sut.GenerateMssvAtFaculty("0023412345", ""));
    }

    [Fact]
    public void GenerateStrongRandom_MeetsPasswordStrengthPolicy()
    {
        for (var i = 0; i < 20; i++)
        {
            var pwd = _sut.GenerateStrongRandom(12);
            var (isValid, err) = _strengthValidator.Validate(pwd);
            Assert.True(isValid, $"Generated password '{pwd}' failed strength policy: {err}");
            Assert.Equal(12, pwd.Length);
        }
    }
}
