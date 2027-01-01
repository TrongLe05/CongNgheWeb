# Plan 1: Xác Thực (Auth), Trang Chủ Cơ Bản & Khung Trang Admin (Admin Shell)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện luồng xác thực đầy đủ (Đăng nhập Email/MSSV, JWT Access + Refresh Token, Bắt buộc đổi mật khẩu lần đầu, Quên mật khẩu + OTP Email 5p, Rate Limit 5 lần/phút), **Trang chủ cơ bản** dùng DTHU Kit, và **Khung Trang Admin cơ bản** (truy cập từ mục Hồ sơ, menu động theo Dynamic RBAC) để Plan 2–7 cắm trực tiếp các module con vào.

**Architecture:** Backend đặt toàn bộ Auth trong `Application/Features/Auth` + `API/Controllers/AuthController.cs`, dùng `BCrypt.Net-Next`, ASP.NET Core Rate Limiting (`5 req / 1 min`), và custom `PermissionAuthorizationHandler` đọc quyền & trạng thái tài khoản từ **`IMemoryCache`** (TTL 2 phút, invalidate tức thì). Frontend dùng Next.js 16 App Router với DTHU Kit (`dthu-ui`), Responsive, không Gradient.

**Tech Stack:** .NET 10, JWT Bearer, BCrypt, MailKit (SMTP OTP), ASP.NET Core RateLimiter, xUnit + Moq, Next.js 16, DTHU Kit (`dthu-ui`), Tailwind CSS 4.

**Spec:** [`Ke_hoach/2026-12-27-ctxh-system-design.md`](../../2026-12-27-ctxh-system-design.md)

## Global Constraints
- Không có trang tự đăng ký (`/register`).
- Đăng nhập bằng **Email** hoặc **MSSV**.
- Đổi mật khẩu kiểm tra độ mạnh (chữ hoa, chữ thường, chữ số, ký tự đặc biệt); tài khoản cấp sẵn (`must_change_password = true`) bị chặn mọi API nghiệp vụ cho tới khi đổi mật khẩu xong; khi đổi mật khẩu thành công phải **cấp ngay cặp `accessToken` + `refreshToken` mới** (tránh deadlock `403`).
- Không nhúng `permissions[]` vào JWT claim; kiểm tra quyền + `is_locked`/`is_deleted` qua **`IMemoryCache` (TTL 2 phút)** và xóa cache ngay khi thay đổi Role/Permission hoặc khóa/xóa user.
- Email **chỉ** dùng gửi OTP reset mật khẩu (hiệu lực **5 phút**, `maxAttempts = 5`, Rate Limit **5 lần / 1 phút** cho `/login`, `/forgot-password/otp`, và `/reset-password`, có bật `UseForwardedHeaders` cho Render và phân vùng theo `IP + identifier`).
- Frontend bắt buộc dùng **DTHU Kit**, **Responsive**, **không Gradient**.

## Review Focus
- OTP đã dùng (`is_used = true`), quá 5 phút, hoặc nhập sai quá 5 lần (`attempts >= 5`) phải bị vô hiệu hóa ngay.
- Tài khoản `is_locked = true` hoặc `is_deleted = true` phải bị từ chối tức thì (nhờ `IMemoryCache` invalidation) ở mọi endpoint, không bị trễ 120 phút.
- Sau khi `POST /auth/change-password` thành công, user dùng `accessToken` mới trả về gọi ngay API khác phải nhận `200 OK` (không kẹt `403`).
- Refresh Token rotation: dùng lại Refresh Token đã bị thu hồi phải trả `401`.
- `FilesController` (chuyển từ Plan 0 sang cuối Plan 1): upload vào `covers/` đòi quyền `activities.create`/`activities.manage`; `GET /files/signed-url` với `evidences/` của SV khác phải trả `403`.

---

### Task 1: Backend Auth — Login (Email/MSSV), JWT Access + Refresh Token, Force Change Password Middleware

**Files:**
- Create: `backend/CongNgheWeb.Application/Features/Auth/DTOs/AuthDtos.cs`
- Create: `backend/CongNgheWeb.Application/Features/Auth/Services/IAuthService.cs`, `AuthService.cs`
- Create: `backend/CongNgheWeb.Infrastructure/Security/JwtTokenGenerator.cs`, `PasswordHasher.cs`, `PasswordStrengthValidator.cs`
- Create: `backend/CongNgheWeb.API/Middleware/ForcePasswordChangeMiddleware.cs`
- Create: `backend/CongNgheWeb.API/Controllers/AuthController.cs`
- Test: `backend/CongNgheWeb.UnitTest/Auth/AuthServiceTests.cs`, `PasswordStrengthValidatorTests.cs`

**Interfaces:**
- Consumes: `IUnitOfWork`, `IRepository<User>`, `IRepository<RefreshToken>`, `IPermissionCacheInvalidator` (Plan 0 — gọi xóa cache ngay trong `change-password` để tránh kẹt `403` trong 2 phút).
- Produces:
  - `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/change-password`
  - JWT claims gọn nhẹ: `sub` (`userId`), `email`, `student_code`, `must_change_password` *(không nhúng `permissions[]` vào JWT)*.
  - `POST /api/v1/auth/change-password` thu hồi refresh token cũ và trả ngay `accessToken` + `refreshToken` mới (`mustChangePassword: false`).

- [ ] **Step 1: Write failing unit tests for login by Email & MSSV, locked/deleted user rejection, password strength validation, and refresh token rotation**
- [ ] **Step 2: Run tests to verify they fail**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter Auth` → Expected: FAIL.
- [ ] **Step 3: Implement `AuthService`, `JwtTokenGenerator`, `PasswordHasher` (BCrypt), `ForcePasswordChangeMiddleware`, và `AuthController`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter Auth` → Expected: PASS.

---

### Task 2: Backend Quên Mật Khẩu + OTP Email (5 phút) & Rate Limiting (5 lần / 1 phút)

**Files:**
- Create: `backend/CongNgheWeb.Application/Common/Interfaces/IEmailOtpSender.cs`
- Create: `backend/CongNgheWeb.Infrastructure/Email/SmtpOtpSender.cs`
- Modify: `backend/CongNgheWeb.Application/Features/Auth/Services/AuthService.cs`
- Modify: `backend/CongNgheWeb.API/Controllers/AuthController.cs`, `Program.cs` (bật `UseForwardedHeaders`, cấu hình RateLimiter `5 req/min` phân vùng theo `IP + identifier` cho `login`, `forgot-password/otp`, và `reset-password`)
- Test: `backend/CongNgheWeb.UnitTest/Auth/PasswordResetOtpTests.cs`

**Interfaces:**
- Produces: `POST /api/v1/auth/forgot-password/otp`, `POST /api/v1/auth/reset-password`.

- [ ] **Step 1: Write failing unit tests for OTP 5-minute expiry, max attempts, single-use invalidation, và reset mật khẩu mới qua BCrypt**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter PasswordResetOtpTests` → Expected: FAIL.
- [ ] **Step 3: Implement `SmtpOtpSender` (MailKit), OTP hash storage (`password_reset_otps`), và ASP.NET Core RateLimiter policy (`5/1min`, trả `429 ProblemDetails`)**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter PasswordResetOtpTests` → Expected: PASS.

---

### Task 3: Backend Dynamic RBAC Authorization Handler (`IMemoryCache`), Scope Resolver & `FilesController`

**Files:**
- Create: `backend/CongNgheWeb.Application/Common/Interfaces/ICurrentUserService.cs`
- Create: `backend/CongNgheWeb.API/Authorization/HasPermissionAttribute.cs`, `PermissionAuthorizationHandler.cs`, `UserAccessCacheService.cs` (implement `IPermissionCacheInvalidator`), `CurrentUserService.cs`
- Create: `backend/CongNgheWeb.API/Controllers/FilesController.cs` (`POST /api/v1/files/upload` phân quyền theo `folder`, `GET /api/v1/files/signed-url` kiểm tra chủ sở hữu/quyền duyệt)
- Test: `backend/CongNgheWeb.UnitTest/Auth/PermissionAuthorizationTests.cs`
- Test: `backend/CongNgheWeb.IntegrationTest/Files/FilesControllerTests.cs`

**Interfaces:**
- Consumes: `IFileStorageService` (Plan 0), `IMemoryCache`.
- Produces: `[HasPermission("module.action")]`, `ICurrentUserService` (`UserId`, `Permissions`, `FacultyScopes`, `IsSchoolWideAdmin`, `CanManageFaculty(Guid facultyId)` — đọc qua `IMemoryCache` và cập nhật tức thì khi invalidate), `POST /api/v1/files/upload`, `GET /api/v1/files/signed-url`.

- [ ] **Step 1: Write failing unit/integration tests for multi-role union, cache invalidation tức thì khi khóa user/đổi quyền, `STAFF` Khoa A bị chặn trên Khoa B, và `FilesController` (`401`, `403` xem minh chứng người khác, `403` SV upload vào `covers/`)**
- [ ] **Step 2: Run tests to verify they fail**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter PermissionAuthorizationTests` → Expected: FAIL.
- [ ] **Step 3: Implement `UserAccessCacheService`, `HasPermissionAttribute`, `PermissionAuthorizationHandler`, `CurrentUserService`, và `FilesController`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter PermissionAuthorizationTests; dotnet test backend/CongNgheWeb.IntegrationTest --filter FilesControllerTests` → Expected: PASS.

---

### Task 4: Frontend — Auth Pages (`/login`, `/forgot-password`, `/force-change-password`), Trang Chủ (`/`) & Khung Admin Shell (`/admin`)

**Files:**
- Create: `frontend/src/contexts/auth-context.tsx`
- Create: `frontend/src/app/(auth)/login/page.tsx`
- Create: `frontend/src/app/(auth)/forgot-password/page.tsx`
- Create: `frontend/src/app/(auth)/force-change-password/page.tsx`
- Modify: `frontend/src/app/layout.tsx`, `frontend/src/app/page.tsx` (Trang chủ cơ bản: header điều hướng, khu vực hoạt động nổi bật + quy định 8.0 ngày CTXH, nút Hồ sơ)
- Create: `frontend/src/app/admin/layout.tsx`, `frontend/src/app/admin/page.tsx` (Khung Admin Shell với sidebar lọc menu động theo `permissions`, mobile drawer, placeholder cards cho các module Plan 2–7)

**Interfaces:**
- Consumes: `apiClient` (Plan 0), `/api/v1/auth/*` (Task 1–2), MCP `dthu-ui` components.
- Produces: `useAuth()` hook, `AdminShell` layout sẵn sàng nhận các trang con `/admin/roles`, `/admin/catalogs`, `/admin/users`, `/admin/activities`, `/admin/attendance`, `/admin/reports`, `/admin/audit-logs`.

- [ ] **Step 1: Tra cứu & cài đặt components cần thiết từ MCP `dthu-ui` (Button, Input, Card, Sidebar/Navbar, Alert, Badge — không dùng Gradient)**
- [ ] **Step 2: Xây dựng `auth-context.tsx` (lưu session, auto-refresh token, tự redirect sang `/force-change-password` nếu `must_change_password = true`) và 3 trang Auth**
- [ ] **Step 3: Xây dựng Trang chủ (`/`) và Khung Admin (`/admin/layout.tsx`, `/admin/page.tsx`) responsive desktop + mobile**
- [ ] **Step 4: Verify Frontend**
  Run: `cd frontend; pnpm lint; pnpm build` → Expected: PASS (0 errors).
