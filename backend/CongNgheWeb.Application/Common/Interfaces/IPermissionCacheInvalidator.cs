namespace CongNgheWeb.Application.Common.Interfaces;

public interface IPermissionCacheInvalidator
{
    void InvalidateUser(Guid userId);
    void InvalidateUsers(IEnumerable<Guid> userIds);
    void InvalidateAll();
}
