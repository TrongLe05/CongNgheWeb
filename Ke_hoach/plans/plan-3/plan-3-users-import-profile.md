# Plan 3: Quản Lý Tài Khoản, Import Excel/CSV & Hồ Sơ Sinh Viên (Song Song)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện phân hệ **Quản lý người dùng (Admin)** (tạo lẻ, chỉnh sửa đầy đủ thông tin tài khoản, khóa/mở khóa, reset mật khẩu, xóa mềm, import hàng loạt theo lớp từ Excel/CSV với mật khẩu `<MSSV>@<MãKhoa>` hoặc ngẫu nhiên mạnh) và **Trang Hồ sơ sinh viên (`/profile`)** kiểu lịch sử trận đấu (tiến độ `X / 8.0 ngày CTXH`, thẻ xanh hoàn thành / đỏ vắng mặt, tự sửa avatar/SĐT/địa chỉ/mật khẩu, và nút điều hướng vào Trang Quản trị).

**Architecture:** Độc lập trong `Application/Features/Users`, `API/Controllers/UsersController.cs`, `/profile`, và `/admin/users`. Đọc tổng hợp ngày CTXH & lịch sử trực tiếp từ `social_work_ledger` + `activity_registrations` bằng **Dapper** (không phụ thuộc code của Plan 5 hay Plan 6).

**Tech Stack:** .NET 10, EF Core + Dapper, ClosedXML / CsvHelper (Import Excel/CSV), BCrypt, Supabase Storage (`avatars/`), xUnit + Moq, Next.js 16, DTHU Kit (`dthu-ui`).

**Spec:** [`Ke_hoach/2026-12-27-ctxh-system-design.md`](../../2026-12-27-ctxh-system-design.md)

## Global Constraints
- Không có tự đăng ký; mọi tài khoản được cấp mới đặt `must_change_password = true`.
- Quy tắc mật khẩu mặc định khi cấp hàng loạt: `<MSSV>@<MãKhoa>` (ví dụ `00234xxxxx@Cnkt` — viết hoa chữ cái đầu mã khoa) HOẶC ngẫu nhiên đủ mạnh (hoa, thường, số, ký tự đặc biệt).
- Sinh viên chỉ tự sửa: `avatar_url`, `address`, `phone`, `password`; bị khóa sửa `student_code`, `faculty_id`, `class_id`, `cohort_id`; **`avatar_url` bắt buộc phải có prefix `avatars/{currentUserId}/`** (chặn `..`, chặn `evidences/`, chặn URL ngoài).
- Admin (quyền `users.manage` / `users.import`) được quyền chỉnh sửa đầy đủ thông tin tài khoản, gán vai trò kèm phạm vi Khoa (`roleAssignments: [{ roleId, facultyId }]`), khóa/mở khóa, reset mật khẩu, và xóa mềm (`is_deleted = true`). Khi khóa/xóa mềm phải **thu hồi toàn bộ Refresh Token** và gọi **`IPermissionCacheInvalidator`** ngay lập tức.
- Khi tạo/import sinh viên mới thành công, gọi `IMandatoryAssignmentService.AssignStudentToUpcomingMandatoryActivitiesAsync(userId)` (no-op ở Plan 0, chạy thật khi ghép Plan 5).
- Lịch sử tham gia trên `/profile` hiển thị nổi bật **màu đỏ** cho `ABSENT`, màu xanh cho `COMPLETED`; tổng mục tiêu mặc định `8.0` ngày.

## Review Focus
- File Excel/CSV import (cột cố định: `StudentCode`, `FullName`, `Email`, `Phone`, `Address` — lớp lấy từ tham số `classId` đã chọn) có dòng trùng MSSV/Email hoặc thiếu dữ liệu bắt buộc: báo lỗi chi tiết theo từng số dòng.
- Sinh viên gửi `PATCH /api/v1/users/me` cố truyền `avatarUrl = "evidences/other-user/pic.jpg"` hoặc truyền thêm `studentCode`/`facultyId` phải bị chặn (`400`) / bỏ qua hoàn toàn.
- Admin tự khóa/tự xóa chính mình HOẶC khóa/xóa tài khoản `ADMIN` hoạt động cuối cùng phải bị chặn (`409 Conflict`).
- Ảnh avatar upload lên Supabase Storage vào đúng prefix `avatars/{userId}/...` trong bucket `ctxh-storage`.
- Tổng ngày CTXH phải tính bằng `decimal` (`0.5 + 0.5 = 1.0`), không bị lỗi làm tròn float.

---

### Task 1: Backend Admin Users CRUD & Bulk Import Excel/CSV theo Lớp

**Files:**
- Create: `backend/CongNgheWeb.Application/Features/Users/DTOs/UserDtos.cs`
- Create: `backend/CongNgheWeb.Application/Features/Users/Services/IUserManagementService.cs`, `UserManagementService.cs`, `DefaultPasswordGenerator.cs`
- Create: `backend/CongNgheWeb.Infrastructure/ImportExport/StudentImportParser.cs` (ClosedXML + CsvHelper)
- Create: `backend/CongNgheWeb.API/Controllers/UsersController.cs`
- Test: `backend/CongNgheWeb.UnitTest/Users/DefaultPasswordGeneratorTests.cs`, `UserImportTests.cs`

**Interfaces:**
- Consumes: `IUnitOfWork`, `IDbConnectionFactory`, `IFileStorageService`, `IMandatoryAssignmentService`, `IPermissionCacheInvalidator`, `IAuditWriter` (Plan 0), `HasPermissionAttribute` (Plan 1).
- Produces: `GET /api/v1/users`, `GET /api/v1/users/{id}`, `POST /api/v1/users`, `GET /api/v1/users/import-template`, `POST /api/v1/users/import`, `PUT /api/v1/users/{id}`, `PATCH /api/v1/users/{id}/lock`, `POST /api/v1/users/{id}/reset-password`, `DELETE /api/v1/users/{id}` (soft delete).

- [ ] **Step 1: Write failing unit tests for `<MSSV>@<MãKhoa>` formatting (`00234xxxxx@Cnkt`), strong random password generator, duplicate MSSV/Email detection on import, và chặn Admin tự xóa/tự khóa chính mình**
- [ ] **Step 2: Run tests to verify they fail**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter Users` → Expected: FAIL.
- [ ] **Step 3: Implement `DefaultPasswordGenerator`, `StudentImportParser`, `UserManagementService`, và các endpoint Admin trong `UsersController`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter Users` → Expected: PASS.

---

### Task 2: Backend Profile & Social Work Match-History Summary (Dapper)

**Files:**
- Create: `backend/CongNgheWeb.Application/Features/Users/Services/IProfileService.cs`, `ProfileService.cs`
- Modify: `backend/CongNgheWeb.API/Controllers/UsersController.cs` (`GET /me`, `PATCH /me`, `GET /me/social-work-summary`)
- Test: `backend/CongNgheWeb.UnitTest/Users/ProfileServiceTests.cs`

**Interfaces:**
- Produces: `GET /api/v1/users/me`, `PATCH /api/v1/users/me` (chỉ nhận `avatar_url`, `phone`, `address`), `GET /api/v1/users/me/social-work-summary` (trả `totalDays`, `targetDays: 8.0`, `isCompleted`, và danh sách lịch sử với `visualState`: `WIN_GREEN` | `LOSS_RED` | `NEUTRAL`).

- [ ] **Step 1: Write failing unit tests for profile update field restrictions và logic map trạng thái `COMPLETED` → xanh, `ABSENT` → đỏ (kèm cờ cảnh báo điểm rèn luyện), `EXCUSED`/`CANCELLED` → trung tính**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter ProfileServiceTests` → Expected: FAIL.
- [ ] **Step 3: Implement `ProfileService` (dùng Dapper truy vấn `social_work_ledger` + `activity_registrations` + `activities`) và nối vào `UsersController`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter ProfileServiceTests` → Expected: PASS.

---

### Task 3: Frontend — Trang Hồ Sơ (`/profile`) & Quản Lý Tài Khoản (`/admin/users`)

**Files:**
- Create: `frontend/src/services/user-service.ts`
- Create: `frontend/src/components/profile/social-work-history-list.tsx` (giao diện lịch sử kiểu trận đấu: thanh tiến độ `X / 8.0 ngày`, thẻ phẳng xanh/đỏ rõ ràng, không Gradient)
- Create: `frontend/src/app/profile/page.tsx` (thông tin cá nhân, upload avatar vào `avatars/`, form sửa SĐT/địa chỉ/đổi pass, nút điều hướng vào `/admin` nếu user có quyền quản trị, lịch sử tham gia)
- Create: `frontend/src/app/admin/users/page.tsx` (danh sách tìm kiếm/lọc theo Khoa/Lớp/trạng thái, modal tạo/sửa đầy đủ, modal Import Excel/CSV chọn chế độ mật khẩu, khóa/mở khóa/xóa mềm)

**Interfaces:**
- Consumes: `useAuth()`, `AdminShell` (Plan 1), `apiClient` (Plan 0), `/api/v1/users/*`, `/api/v1/files/upload`.

- [ ] **Step 1: Tạo `user-service.ts` và component `social-work-history-list.tsx` dùng DTHU Kit (không Gradient, Responsive)**
- [ ] **Step 2: Xây dựng `/profile/page.tsx` và `/admin/users/page.tsx`**
- [ ] **Step 3: Verify Frontend**
  Run: `cd frontend; pnpm lint; pnpm build` → Expected: PASS.
