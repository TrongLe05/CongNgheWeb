# Plan 5: Đăng Ký Hoạt Động, Bắt Buộc, Whitelist & Waitlist (Song Song)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện toàn bộ nghiệp vụ **Đăng ký tham gia hoạt động**: chống vượt slot đồng thời (`SELECT ... FOR UPDATE`), chặn trùng khung giờ, tự động gán sinh viên cho hoạt động **Bắt buộc** (tự động hủy hoạt động không bắt buộc trùng giờ + cho phép gửi đơn xin vắng có minh chứng đến `end_time + 24h`), **Whitelist** (mở sớm theo Khóa/Khoa/Role & suất riêng `separate_quota_limit`), **Waitlist FIFO**, hủy tự do / xin duyệt hủy sau hạn, và xuất danh sách đăng ký ra **Excel**.

**Architecture:** Độc lập trong `Application/Features/Registrations`, `API/Controllers/RegistrationsController.cs`, và các component cắm vào `/activities/[id]` + trang quản trị `/admin/activities/[id]/registrations`.

**Tech Stack:** .NET 10, EF Core + Dapper (PostgreSQL Row Lock `FOR UPDATE`), ClosedXML (Export Excel), Supabase Storage (`evidences/`), xUnit + Moq, Next.js 16, DTHU Kit (`dthu-ui`).

**Spec:** [`Ke_hoach/2026-12-27-ctxh-system-design.md`](../../2026-12-27-ctxh-system-design.md)

## Global Constraints
- Chống vượt `max_participants` và race condition đôn Waitlist bằng PostgreSQL **`SELECT ... FOR UPDATE`** trên dòng `activities` trong cả `POST /registrations` lẫn `DELETE /registrations/me`.
- Hủy rồi đăng ký lại: **tái kích hoạt (UPDATE)** bản ghi `CANCELLED` hiện có thay vì INSERT mới (tránh lỗi `UNIQUE (activity_id, user_id)`).
- Đôn Waitlist FIFO: chỉ đôn khi người hủy đang là `REGISTERED` (`NORMAL`) trong thời gian còn mở đăng ký; dùng vòng lặp FIFO kiểm tra và bỏ qua người đầu Waitlist nếu bị trùng khung giờ mới phát sinh.
- Chặn tuyệt đối đăng ký 2 hoạt động trùng khung giờ (`[start_time, end_time]`).
- Hoạt động bắt buộc tự động gán toàn bộ sinh viên thuộc `target_scope` và **tự động hủy** hoạt động không bắt buộc trùng giờ (gửi thông báo qua `IRealtimePublisher`).
- Xin hủy / xin phép vắng hoạt động bắt buộc kèm lý do + minh chứng được gửi từ trước hoạt động đến tối đa **`end_time + 24h`** *(cho phép gửi kể cả khi `AttendanceSettlementWorker` đã đánh `ABSENT` trong hạn 24h)*; khi duyệt `approved = true` → chuyển `EXCUSED` và **tự động đặt `is_revoked = true` cho `ABSENT_WARNING`** (nếu có); khi duyệt `approved = false` → khôi phục lại trạng thái trước đó (`REGISTERED` hoặc `ABSENT`).
- Sau `registration_close_at`: không cho tự hủy (chỉ gửi `cancel-request` chờ duyệt) và đơn hủy được duyệt **không** tự động đôn Waitlist.
- Bỏ chế độ duyệt từng người đăng ký; chỉ giữ 1 thao tác **Cán bộ/BTC/Admin loại SV khỏi danh sách kèm lý do** (`DELETE /registrations/{regId}`) có gửi thông báo & ghi `IAuditWriter`.

## Review Focus
- 20 request đồng thời đăng ký vào 1 slot cuối cùng: chỉ đúng 1 request thành `REGISTERED`, 19 request còn lại thành `WAITLISTED` (không bao giờ vượt `max_participants`).
- Sinh viên thuộc suất riêng (`is_separate_quota = true`): không chiếm slot của `max_participants`, nhưng vẫn bị chặn nếu vượt `separate_quota_limit` (nếu có cấu hình).
- Hoạt động có `early_access_start_at`: sinh viên không thuộc Whitelist đăng ký trong khung mở sớm phải nhận `403 ProblemDetails`.
- Đơn xin phép vắng hoạt động bắt buộc gửi sau `end_time + 24h` phải bị từ chối `400 ProblemDetails`.
- Hủy tự do trong thời gian còn mở đăng ký phải tự động đôn người đầu tiên trong `WAITLISTED` (theo `registered_at` tăng dần) nếu người đó không bị trùng giờ mới phát sinh.

---

### Task 1: Backend Core Registration Engine (Row Lock, Trùng Giờ, Whitelist, Waitlist & Hủy)

**Files:**
- Create: `backend/CongNgheWeb.Application/Features/Registrations/DTOs/RegistrationDtos.cs`
- Create: `backend/CongNgheWeb.Application/Features/Registrations/Services/IRegistrationService.cs`, `RegistrationService.cs`
- Create: `backend/CongNgheWeb.API/Controllers/RegistrationsController.cs`
- Test: `backend/CongNgheWeb.UnitTest/Registrations/RegistrationServiceTests.cs`
- Test: `backend/CongNgheWeb.IntegrationTest/Registrations/RegistrationConcurrencyTests.cs`

**Interfaces:**
- Consumes: `IUnitOfWork`, `IDbConnectionFactory`, `ICurrentUserService`, `IRealtimePublisher`, `IAuditWriter` (Plan 0 & 1).
- Produces:
  - `POST /api/v1/activities/{id}/registrations` (hỗ trợ tái kích hoạt bản ghi `CANCELLED`)
  - `DELETE /api/v1/activities/{id}/registrations/me` (khóa `FOR UPDATE`, lặp FIFO đôn Waitlist)
  - `DELETE /api/v1/activities/{id}/registrations/{regId}` (BTC/Cán bộ/Admin loại SV kèm lý do)
  - `POST /api/v1/activities/{id}/registrations/me/cancel-request`
  - `PATCH /api/v1/activities/{id}/registrations/{regId}/cancel-review`
  - `GET/PUT /api/v1/activities/{id}/whitelists`
  - `GET /api/v1/activities/{id}/registrations`, `GET /api/v1/activities/{id}/registrations/export`

- [ ] **Step 1: Write failing unit tests for time-overlap rejection (`409`), re-registering after `CANCELLED`, Whitelist early-access & separate quota cap, Waitlist FIFO loop skipping overlapping student, chặn tự hủy sau hạn đóng, và BTC loại SV kèm lý do**
- [ ] **Step 2: Run tests to verify they fail**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter RegistrationServiceTests` → Expected: FAIL.
- [ ] **Step 3: Implement `RegistrationService` (PostgreSQL `FOR UPDATE` + Dapper/EF Core + `IAuditWriter`) và `RegistrationsController` (kèm xuất Excel bằng ClosedXML & Whitelist endpoints)**
- [ ] **Step 4: Run unit & real PostgreSQL concurrency integration tests (chống test "an toàn ảo")**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter RegistrationServiceTests; dotnet test backend/CongNgheWeb.IntegrationTest --filter RegistrationConcurrencyTests` → Expected: PASS.

---

### Task 2: Backend Mandatory Auto-Assignment & Conflict Auto-Cancel

**Files:**
- Create: `backend/CongNgheWeb.Application/Features/Registrations/Services/MandatoryAssignmentService.cs` *(triển khai interface `IMandatoryAssignmentService` đã tạo sẵn ở Plan 0 tại `Application/Common/Interfaces/IMandatoryAssignmentService.cs` và đăng ký DI thay thế bản no-op)*
- Test: `backend/CongNgheWeb.UnitTest/Registrations/MandatoryAssignmentTests.cs`

**Interfaces:**
- Produces:
  - `AssignStudentsToMandatoryActivityAsync(Guid activityId, CancellationToken ct)` (gọi khi hoạt động bắt buộc được công bố)
  - `AssignStudentToUpcomingMandatoryActivitiesAsync(Guid userId, CancellationToken ct)` (gọi khi tạo/import sinh viên mới vào Khoa/Lớp)

- [ ] **Step 1: Write failing unit tests for auto-assigning matching `target_scope`, auto-cancelling overlapping non-mandatory registrations + publishing notification, và kiểm tra hạn nộp đơn xin phép `end_time + 24h`**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter MandatoryAssignmentTests` → Expected: FAIL.
- [ ] **Step 3: Implement `MandatoryAssignmentService`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter MandatoryAssignmentTests` → Expected: PASS.

---

### Task 3: Frontend — Panel Đăng Ký/Hủy/Xin Phép & Quản Lý Danh Sách Đăng Ký

**Files:**
- Create: `frontend/src/services/registration-service.ts`
- Create: `frontend/src/components/registrations/registration-action-panel.tsx` (hiển thị slot, trạng thái Whitelist/Waitlist, nút Đăng ký / Hủy / Gửi đơn xin phép kèm upload minh chứng vào `evidences/`)
- Create: `frontend/src/app/admin/activities/[id]/registrations/page.tsx` (danh sách đăng ký, lọc theo trạng thái, tab/modal cấu hình **Whitelist** gọi `GET/PUT /whitelists`, nút **Loại SV kèm lý do** gọi `DELETE /registrations/{regId}`, duyệt đơn xin hủy/vắng, tải Excel)

**Interfaces:**
- Consumes: `AdminShell` (Plan 1), `apiClient` (Plan 0), `/api/v1/activities/{id}/registrations/*`, `/api/v1/files/upload`.

- [ ] **Step 1: Tạo `registration-service.ts` và `registration-action-panel.tsx` dùng DTHU Kit, Responsive, không Gradient**
- [ ] **Step 2: Xây dựng trang `/admin/activities/[id]/registrations/page.tsx`**
- [ ] **Step 3: Verify Frontend**
  Run: `cd frontend; pnpm lint; pnpm build` → Expected: PASS.
