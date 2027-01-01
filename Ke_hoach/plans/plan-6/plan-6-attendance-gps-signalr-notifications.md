# Plan 6: Điểm Danh GPS Thông Minh, SignalR Real-Time & Thông Báo (Song Song)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện hệ thống **SignalR Real-time** (`/hubs/ctxh`), **Điểm danh GPS thông minh** (chỉ 1 phiên điểm danh chính, kiểm tra bán kính Haversine + so cụm median phát hiện outlier `> 100m` → `ANOMALY_PENDING`), **Điểm danh dự phòng** (thủ công, QR tĩnh, và `AUTO_FALLBACK` chờ duyệt khi BTC quên mở phiên), **Khiếu nại minh chứng** (Supabase Storage `evidences/` Signed URL), **Chốt tự động cộng ngày CTXH (`social_work_ledger`)** sau khi kết thúc, và **Thông báo trong ứng dụng (In-app Notifications)**.

**Architecture:** Triển khai `SignalRRealtimePublisher` thay thế no-op default từ Plan 0, đặt toàn bộ nghiệp vụ điểm danh trong `Application/Features/Attendance`, thông báo trong `Application/Features/Notifications`, và job chốt điểm danh trong `Infrastructure/BackgroundJobs/AttendanceSettlementWorker.cs`.

**Tech Stack:** .NET 10, ASP.NET Core SignalR, EF Core + Dapper, `BackgroundService`, Supabase Storage (`evidences/` Signed URL), xUnit + Moq, Next.js 16 (`@microsoft/signalr`), DTHU Kit (`dthu-ui`).

**Spec:** [`Ke_hoach/2026-12-27-ctxh-system-design.md`](../../2026-12-27-ctxh-system-design.md)

## Global Constraints
- Không có đợt kiểm tra GPS giữa giờ và không dùng Check-in/Check-out 2 lần — chỉ dùng 1 phiên điểm danh chính (`MAIN_ATTENDANCE`).
- Ngưỡng bất thường GPS: vượt `geofence_radius_meters` HOẶC khoảng cách Haversine tới **tâm cụm median** `> 100m` (khi số mẫu `>= 5`). Khi đóng phiên (`POST /attendance-sessions/{sid}/close` hoặc khi hết hạn), bắt buộc **chạy lại `AnalyzeCluster` trên toàn bộ phiên** để bắt các ca gian lận check-in sớm lúc `< 5` mẫu.
- Nếu BTC quên mở phiên điểm danh khi đến `end_time`: tự động tạo phiên `AUTO_FALLBACK` (`PENDING_APPROVAL`, chưa cộng ngày) và báo BTC vào duyệt chốt.
- `AttendanceSettlementWorker` chỉ đánh `ABSENT` cho bản ghi `REGISTERED` không có điểm danh (tuyệt đối không ghi đè `EXCUSED` hoặc `CANCEL_PENDING`); khi duyệt `EXCUSED` hoặc duyệt `AttendanceAppeal`, tự động đánh dấu `is_revoked = true` cho `ABSENT_WARNING` (nếu có).
- Không bao giờ cộng trùng ngày CTXH trong `social_work_ledger` (Partial Unique Index `WHERE entry_type IN ('ACTIVITY_COMPLETED', 'APPEAL_APPROVED')`).
- Minh chứng khiếu nại lưu tại `evidences/` trong bucket `ctxh-storage` và chỉ xem được qua Signed URL ngắn hạn sau khi kiểm tra quyền.
- Mọi thao tác mở/đóng phiên, duyệt bất thường, duyệt `AUTO_FALLBACK`, duyệt khiếu nại đều ghi qua `IAuditWriter`.

## Review Focus
- 1–2 điểm GPS giả mạo ở cách 50km không được kéo lệch tâm cụm của 50 sinh viên thật (dùng **coordinate-wise median**, không dùng mean).
- Sinh viên có tham gia nhưng quên bấm điểm danh vẫn gửi được `POST /api/v1/activities/{id}/appeals` (`attendance_record_id = null`) kèm minh chứng ảnh.
- Chạy `AttendanceSettlementWorker` 2 lần liên tiếp (idempotency) không được tạo bản ghi trùng trong `social_work_ledger` hay gửi trùng thông báo.
- Kết nối SignalR từ trình duyệt phải truyền JWT qua `accessTokenFactory` và tự động join lại group `activity:{id}` sau khi mất mạng/reconnect.
- Sinh viên không thuộc danh sách `REGISTERED`/`MANDATORY` của hoạt động cố gọi check-in phải trả `403 ProblemDetails`.

---

### Task 1: Backend Thuật Toán GPS Haversine & So Cụm Outlier (`> 100m`)

**Files:**
- Create: `backend/CongNgheWeb.Domain/Services/GpsClusterAnalyzer.cs` (pure domain service: Haversine distance, coordinate-wise median centroid, outlier classification `> 100m`)
- Test: `backend/CongNgheWeb.UnitTest/Attendance/GpsClusterAnalyzerTests.cs`

**Interfaces:**
- Produces: `GpsClusterAnalyzer.CalculateDistanceMeters(double lat1, double lng1, double lat2, double lng2)` và `AnalyzeCluster(IReadOnlyList<GpsSample> samples, double venueLat, double venueLng, double radiusMeters, double outlierThresholdMeters = 100)`.

- [ ] **Step 1: Write failing unit tests for exact Haversine distance, median centroid resilience against 2 far fake points, flagging `> 100m` outlier, flagging out-of-venue radius, và behavior khi `< 5` mẫu**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter GpsClusterAnalyzerTests` → Expected: FAIL.
- [ ] **Step 3: Implement `GpsClusterAnalyzer`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter GpsClusterAnalyzerTests` → Expected: PASS.

---

### Task 2: Backend SignalR Hub (`/hubs/ctxh`) & In-App Notifications

**Files:**
- Create: `backend/CongNgheWeb.API/Hubs/CtxhHub.cs`
- Create: `backend/CongNgheWeb.API/RealTime/SignalRRealtimePublisher.cs` (implement `IRealtimePublisher` từ Plan 0)
- Create: `backend/CongNgheWeb.Application/Features/Notifications/Services/INotificationService.cs`, `NotificationService.cs`
- Create: `backend/CongNgheWeb.API/Controllers/NotificationsController.cs`
- Modify: `backend/CongNgheWeb.API/Program.cs` (MapHub `/hubs/ctxh` với JWT auth)
- Test: `backend/CongNgheWeb.UnitTest/Notifications/NotificationServiceTests.cs`

**Interfaces:**
- Produces: `/hubs/ctxh`, `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{id}/read`, `PATCH /api/v1/notifications/read-all`.

- [ ] **Step 1: Write failing unit tests for creating notifications, marking read, và pushing SignalR event**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter NotificationServiceTests` → Expected: FAIL.
- [ ] **Step 3: Implement `CtxhHub`, `SignalRRealtimePublisher`, `NotificationService`, và `NotificationsController`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter NotificationServiceTests` → Expected: PASS.

---

### Task 3: Backend Attendance Sessions, Appeals & `AttendanceSettlementWorker`

**Files:**
- Create: `backend/CongNgheWeb.Application/Features/Attendance/DTOs/AttendanceDtos.cs`
- Create: `backend/CongNgheWeb.Application/Features/Attendance/Services/IAttendanceService.cs`, `AttendanceService.cs`
- Create: `backend/CongNgheWeb.Infrastructure/BackgroundJobs/AttendanceSettlementWorker.cs`
- Create: `backend/CongNgheWeb.API/Controllers/AttendanceController.cs`, `AppealsController.cs`
- Test: `backend/CongNgheWeb.UnitTest/Attendance/AttendanceServiceTests.cs`, `AttendanceSettlementTests.cs`

**Interfaces:**
- Consumes: `GpsClusterAnalyzer`, `IRealtimePublisher`, `IFileStorageService`, `IAuditWriter`, `IUnitOfWork`, `IDbConnectionFactory`.
- Produces: `GET/POST /api/v1/activities/{id}/attendance-sessions`, `POST /api/v1/attendance-sessions/{sid}/close` (re-evaluate toàn phiên), `POST /api/v1/attendance-sessions/{sid}/check-in`, `POST /api/v1/attendance-sessions/{sid}/approve-auto`, `GET /api/v1/activities/{id}/attendance-records`, `POST /api/v1/activities/{id}/attendance-records/manual`, `GET /api/v1/activities/{id}/attendance-records/anomalies`, `PATCH /api/v1/attendance-records/{rid}/review`, `GET/POST /api/v1/activities/{id}/appeals`, `PATCH /api/v1/appeals/{aid}/review`, và job chốt tự động.

- [ ] **Step 1: Write failing unit tests for GPS check-in, re-evaluating `< 5` early spoofers on `/close`, QR fallback bypass GPS, `AUTO_FALLBACK` creation when 0 sessions opened, not marking `EXCUSED`/`CANCEL_PENDING` as `ABSENT`, idempotent credit settlement, và appeal approval revoking `ABSENT_WARNING` + awarding credits**
- [ ] **Step 2: Run tests to verify they fail**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter Attendance` → Expected: FAIL.
- [ ] **Step 3: Implement `AttendanceService`, `AttendanceSettlementWorker`, `AttendanceController`, và `AppealsController`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter Attendance` → Expected: PASS.

---

### Task 4: Frontend — SignalR Client, Nút Điểm Danh GPS, Chuông Thông Báo & Trang Xử Lý Bất Thường/Khiếu Nại

**Files:**
- Create: `frontend/src/lib/signalr-client.ts` (kết nối `/hubs/ctxh` với JWT & auto-reconnect)
- Create: `frontend/src/services/attendance-service.ts`, `notification-service.ts`
- Create: `frontend/src/components/attendance/attendance-button-panel.tsx` (nhận sự kiện `AttendanceSessionOpened`, gọi `navigator.geolocation`, hiển thị trạng thái hợp lệ/bất thường & form gửi khiếu nại minh chứng)
- Create: `frontend/src/components/notifications/notification-bell.tsx` (chuông thông báo real-time gắn lên Header)
- Create: `frontend/src/app/admin/attendance/page.tsx` (mở/đóng phiên điểm danh, bật QR dự phòng, tick thủ công, duyệt phiên `AUTO_FALLBACK`, xem bản đồ/danh sách ca bất thường `> 100m` & duyệt khiếu nại kèm Signed URL minh chứng)

**Interfaces:**
- Consumes: `useAuth()`, `AdminShell` (Plan 1), `/hubs/ctxh`, `/api/v1/attendance*`, `/api/v1/appeals*`, `/api/v1/notifications*`.

- [ ] **Step 1: Cài `@microsoft/signalr`, tạo `signalr-client.ts`, `attendance-service.ts`, `notification-service.ts`**
- [ ] **Step 2: Xây dựng `attendance-button-panel.tsx`, `notification-bell.tsx`, và `/admin/attendance/page.tsx` dùng DTHU Kit, Responsive (mobile-first cho nút điểm danh), không Gradient**
- [ ] **Step 3: Verify Frontend**
  Run: `cd frontend; pnpm lint; pnpm build` → Expected: PASS.
