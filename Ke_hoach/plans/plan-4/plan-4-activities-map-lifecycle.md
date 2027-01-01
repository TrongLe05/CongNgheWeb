# Plan 4: Quản Lý Hoạt Động, Bản Đồ Google Maps (`MapPicker`) & Tự Động Lưu Trữ (Song Song)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện phân hệ **Quản lý Hoạt động CTXH**: CRUD hoạt động, quy trình duyệt theo vai trò (Cán bộ → `PENDING` → BTC Khoa/Trường/Admin duyệt; BTC kể cả đơn vị bên ngoài & Admin đăng thẳng), vòng đời trạng thái, chặn xóa hoạt động đã kết thúc, `BackgroundService` tự động ẩn vào Kho lưu trữ, tích hợp component **`MapPicker` (Google Maps JS API lọc sạch POI + chọn bán kính)**, và giao diện xem danh sách / chi tiết / kho lưu trữ / quản trị hoạt động.

**Architecture:** Độc lập trong `Application/Features/Activities`, `Infrastructure/BackgroundJobs/ActivityLifecycleWorker.cs`, `API/Controllers/ActivitiesController.cs`, `/activities`, `/activities/[id]` và `/admin/activities`.

**Tech Stack:** .NET 10, EF Core + Dapper, `BackgroundService`, Supabase Storage (`covers/`), xUnit + Moq, Next.js 16, DTHU Kit (`dthu-ui`), Google Maps JavaScript API (`MapPicker`).

**Spec:** [`Ke_hoach/2026-12-27-ctxh-system-design.md`](../../2026-12-27-ctxh-system-design.md) & [`Ke_hoach/note.md`](../../note.md)

## Global Constraints
- `Cán bộ (Staff)` thuộc Khoa A tạo hoạt động → `DRAFT` (nếu `isDraft = true`) hoặc `PENDING` (chỉ duyệt bởi BTC Khoa A, BTC cấp Trường, hoặc Admin); `Ban tổ chức (Organizer)` (Khoa / Trường / External) và `Admin` tạo → `DRAFT` (nếu `isDraft = true`) hoặc đăng thẳng (`UPCOMING`/`REGISTRATION_OPEN`) không cần duyệt.
- Khi hoạt động **Bắt buộc** được công bố (trực tiếp hoặc sau khi duyệt), gọi `IMandatoryAssignmentService.AssignStudentsToMandatoryActivityAsync(activityId)`.
- Phạm vi Khoa: Cán bộ/BTC Khoa A chỉ sửa/quản lý hoạt động Khoa A; External chỉ quản lý hoạt động do mình tạo (`created_by`).
- Route dùng ràng buộc `{id:guid}` cho `GET/PUT/DELETE /api/v1/activities/{id:guid}` để tránh xung đột định tuyến với `GET /api/v1/activities/archived`.
- **Cấm xóa hoàn toàn** hoạt động ở trạng thái `ENDED` (trả `409 Conflict`); tự động ẩn vào Kho lưu trữ (`is_archived = true`) sau số ngày cấu hình (mặc định 30 ngày) nhưng vẫn xem lại được qua `GET /api/v1/activities/archived`.
- `MapPicker` tách riêng 1 component dùng Google Maps JS API với `styles` ẩn toàn bộ `poi` và `clickableIcons: false`, nhận key từ `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (xem `Ke_hoach/note.md`).

## Review Focus
- Sửa `social_work_days` hoặc `start_time`/`end_time` khi hoạt động đã `IN_PROGRESS` hoặc `ENDED` phải bị chặn (`409 Conflict`); sửa `maxParticipants < currentRegisteredCount` phải trả `409 Conflict`.
- Validate đầy đủ: `registrationOpenAt < registrationCloseAt <= startTime < endTime`, `-90 <= latitude <= 90`, `-180 <= longitude <= 180`, `geofenceRadiusMeters > 0`, `socialWorkDays > 0`.
- Khi `POST /api/v1/activities/{id:guid}/cancel` thành công: phải tự động chuyển toàn bộ `activity_registrations` đang `REGISTERED`/`WAITLISTED` sang `CANCELLED` và đẩy thông báo SignalR.
- Cán bộ Khoa A cố gọi `PUT /api/v1/activities/{id:guid}` của Khoa B phải trả `403 Forbidden`.
- Khi thiếu `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` ở môi trường dev, `MapPicker` hiển thị thông báo rõ ràng + cho nhập tọa độ `lat/lng` và bán kính thủ công để không crash trang.

---

### Task 1: Backend Activities CRUD, Workflow Duyệt & Guard Chặn Xóa

**Files:**
- Create: `backend/CongNgheWeb.Application/Features/Activities/DTOs/ActivityDtos.cs`
- Create: `backend/CongNgheWeb.Application/Features/Activities/Services/IActivityService.cs`, `ActivityService.cs`
- Create: `backend/CongNgheWeb.API/Controllers/ActivitiesController.cs`
- Test: `backend/CongNgheWeb.UnitTest/Activities/ActivityServiceTests.cs`

**Interfaces:**
- Consumes: `IUnitOfWork`, `IDbConnectionFactory`, `ICurrentUserService`, `IRealtimePublisher`, `IAuditWriter`, `IMandatoryAssignmentService` (Plan 0 & 1).
- Produces: `GET/POST /api/v1/activities` (hỗ trợ `isDraft` & cấu hình `whitelists[]`), `GET/PUT/DELETE /api/v1/activities/{id:guid}`, `GET /api/v1/activities/archived`, `POST /{id:guid}/submit`, `POST /{id:guid}/approve`, `POST /{id:guid}/reject`, `POST /{id:guid}/cancel`.

- [ ] **Step 1: Write failing unit tests for Staff vs Organizer/Admin creation status, Faculty/External scope isolation, rejecting `DELETE` on `ENDED` activities, locking time/credits on `IN_PROGRESS`/`ENDED`, và resubmit từ `REJECTED`**
- [ ] **Step 2: Run tests to verify they fail**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter ActivityServiceTests` → Expected: FAIL.
- [ ] **Step 3: Implement `ActivityService` (EF Core cho ghi + Dapper cho tìm kiếm/lọc/phân trang/lưu trữ) và `ActivitiesController`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter ActivityServiceTests` → Expected: PASS.

---

### Task 2: Backend `ActivityLifecycleWorker` (Tự Động Chuyển Trạng Thái & Tự Động Lưu Trữ)

**Files:**
- Create: `backend/CongNgheWeb.Infrastructure/BackgroundJobs/ActivityLifecycleWorker.cs`
- Modify: `backend/CongNgheWeb.API/Program.cs` (đăng ký HostedService + cấu hình `ActivityArchiveDays = 30`)
- Test: `backend/CongNgheWeb.UnitTest/Activities/ActivityLifecycleTests.cs`

**Interfaces:**
- Produces: Job nền tự động cập nhật trạng thái theo đồng hồ UTC (`UPCOMING` → `REGISTRATION_OPEN` → `REGISTRATION_CLOSED` → `IN_PROGRESS` → `ENDED`) và chuyển `is_archived = true` cho hoạt động `ENDED` quá `ActivityArchiveDays`.

- [ ] **Step 1: Write failing unit tests for state transitions theo mốc thời gian và auto-archive sau 30 ngày**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter ActivityLifecycleTests` → Expected: FAIL.
- [ ] **Step 3: Implement `ActivityLifecycleWorker` (tách logic xử lý ra `IActivityLifecycleProcessor` để dễ unit test)**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter ActivityLifecycleTests` → Expected: PASS.

---

### Task 3: Frontend — `MapPicker` (Google Maps lọc POI), Trang Danh Sách/Chi Tiết (`/activities`) & Quản Trị (`/admin/activities`)

**Files:**
- Create: `frontend/src/services/activity-service.ts`
- Create: `frontend/src/components/maps/map-picker.tsx` (Google Maps JS API ẩn toàn bộ `poi`, `clickableIcons: false`, bấm chọn tọa độ + vẽ vòng bán kính `geofence_radius_meters`, có fallback nhập tọa độ nếu chưa có API key)
- Create: `frontend/src/app/activities/page.tsx` (tìm kiếm, lọc trạng thái/khoa/bắt buộc, tab Kho lưu trữ, phân trang)
- Create: `frontend/src/app/activities/[id]/page.tsx` (chi tiết hoạt động, xem bản đồ vị trí, vùng slot cắm cho nút Đăng ký ở Plan 5 và nút Điểm danh ở Plan 6)
- Create: `frontend/src/app/admin/activities/page.tsx` (tạo/sửa với `MapPicker` + upload ảnh bìa vào `covers/` + phần cấu hình danh sách **Whitelist** ưu tiên mở sớm/suất riêng, lưu Nháp hoặc gửi duyệt, duyệt/từ chối hoạt động của Cán bộ)

**Interfaces:**
- Consumes: `AdminShell` (Plan 1), `apiClient` (Plan 0), `/api/v1/activities/*`, `/api/v1/files/upload`.

- [ ] **Step 1: Xây dựng `activity-service.ts` và component `map-picker.tsx` tách biệt hoàn toàn**
- [ ] **Step 2: Xây dựng `/activities/page.tsx`, `/activities/[id]/page.tsx`, và `/admin/activities/page.tsx` dùng DTHU Kit, Responsive, không Gradient**
- [ ] **Step 3: Verify Frontend**
  Run: `cd frontend; pnpm lint; pnpm build` → Expected: PASS.
