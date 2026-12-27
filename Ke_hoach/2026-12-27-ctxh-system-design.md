# Bản Thiết Kế Tổng Thể Hệ Thống (System Design Spec) — Quản Lý Hoạt Động Công Tác Xã Hội

> **Ngày lập:** 2026-12-27  
> **Trạng thái:** 🟢 Đã duyệt (Approved)  
> **Tài liệu nguồn:** [`Docs/cot-loi.md`](../Docs/cot-loi.md), [`AI/Rule/rule.md`](../AI/Rule/rule.md)  
> **Ghi chú kỹ thuật mở:** [`Ke_hoach/note.md`](./note.md)

---

## 1. Ý Định, Mục Tiêu & Phạm Vi

### 1.1. Ý định & Mục tiêu (Intent & Goals)
Số hóa toàn bộ quy trình quản lý ngày công tác xã hội (CTXH) của sinh viên, thay thế hoàn toàn quy trình giấy tờ truyền thống — từ khâu cấp tài khoản, tạo và duyệt hoạt động, đăng ký có ưu tiên (Whitelist/Waitlist), điểm danh GPS thông minh theo thời gian thực, đến tự động cộng ngày CTXH và xuất báo cáo thống kê.

- **Chỉ tiêu tốt nghiệp:** Mỗi sinh viên cần tích lũy tối thiểu **`8.0` ngày CTXH** (chuẩn tham chiếu `4 giờ = 0.5 ngày`, tùy chỉnh linh hoạt theo hoạt động bằng kiểu `decimal`).
- **Đối tượng phục vụ:** Sinh viên, Cán bộ Khoa (Staff), Ban tổ chức (Organizer — Khoa / Trường / đơn vị bên ngoài), Quản trị viên (Admin).

### 1.2. Không làm (Non-Goals / Out of Scope)
- Không có trang tự đăng ký (Self-Register); toàn bộ tài khoản do hệ thống cấp.
- Không phát triển ứng dụng Mobile Native (chỉ xây dựng Web Responsive).
- Không tích hợp thanh toán trực tuyến, không tích hợp SSO thật của trường.
- Không gửi email thông báo đại trà (Email chỉ phục vụ duy nhất **OTP reset mật khẩu**).
- Các tính năng phụ (*Thành tựu / Achievements*, *Bảng xếp hạng / Leaderboard*) để lại ở backlog, không nằm trong phạm vi thiết kế triển khai hiện tại.

### 1.3. Tiêu chí thất bại cần tránh (Anti-Goals)
- **Vượt slot đăng ký** khi hàng trăm sinh viên bấm đăng ký cùng lúc.
- **Mất hoặc sai lệch lịch sử ngày CTXH** do hoạt động đã kết thúc bị xóa hoặc sửa tay không để lại dấu vết.
- **Gian lận điểm danh GPS** nhưng hệ thống không phát hiện được ca lệch vị trí bất thường.
- **Lộ dữ liệu giữa các Khoa** (Cán bộ Khoa A sửa/xóa được hoạt động của Khoa B).
- **Test "an toàn ảo"** (test xanh nhưng logic concurrency, trùng giờ, GPS outlier, phân quyền bị lỗi).

---

## 2. Ràng Buộc Kỹ Thuật (Constraints)

| Lớp | Ràng buộc bắt buộc |
| :--- | :--- |
| **Backend** | ASP.NET Core Web API (`.NET 10`), Clean Architecture (`Domain`, `Application`, `Infrastructure`, `API`, `UnitTest`, `IntegrationTest`), SOLID, Repository + Unit of Work. |
| **Database & Storage** | **PostgreSQL trên Supabase** kết hợp **Entity Framework Core** (ghi dữ liệu, transaction, migrations) + **Dapper** (truy vấn đọc phức tạp, báo cáo, phân trang lớn, tổng hợp GPS); lưu trữ tệp trên **Supabase Storage**. |
| **API & Real-time** | RESTful chuẩn (endpoint danh từ số nhiều `/api/v1/...`, HTTP Status Codes chuẩn, Pagination/Filtering/Sorting, `ProblemDetails`, OpenAPI + Scalar `/scalar/v1`), **SignalR** đồng bộ real-time. |
| **Bảo mật** | **JWT** (Access Token + Refresh Token), **BCrypt** hash mật khẩu, **Dynamic RBAC** kết hợp phạm vi Khoa/Trường, **Rate Limit 5 lần / 1 phút** cho đăng nhập & OTP. |
| **Logging & Test** | **Serilog**, **xUnit + Moq** (Unit Test thực chất cho nghiệp vụ lõi) + Integration Test. |
| **Frontend** | **Next.js 16** (App Router), React 19, TypeScript, Tailwind CSS 4 (`pnpm`), UI Kit **DTHU Kit** qua MCP `dthu-ui`, bắt buộc **Responsive**, **tuyệt đối không sử dụng Gradient**. |
| **Môi trường** | `Dockerfile` cho API + `docker-compose.yml` khởi chạy đồng thời **API + PostgreSQL** bằng `docker compose up` (phục vụ dev/test cục bộ; môi trường dùng chung & production trỏ `ConnectionStrings__DefaultConnection` sang **Supabase PostgreSQL**). |

---

## 3. Phương Án Kiến Trúc (Approaches)

Hai phương án đã được cân nhắc trên stack `.NET 10 + PostgreSQL + SignalR + Next.js`:

1. **Cách A — Modular Monolith + SignalR & BackgroundService tích hợp sẵn (Được chọn):**
   - Một dịch vụ API duy nhất chia rạch ròi theo **9 module nghiệp vụ** xuyên suốt Clean Architecture.
   - Chống vượt slot bằng **PostgreSQL Row Lock (`SELECT ... FOR UPDATE`)** trong transaction.
   - Chạy tác vụ định kỳ (chuyển trạng thái hoạt động, tự động cộng ngày CTXH khi kết thúc, tự động ẩn hoạt động cũ vào kho lưu trữ) bằng ASP.NET Core **`BackgroundService`**.
   - **Lý do chọn:** `docker compose up` cực gọn (chỉ `api` + `postgres`), dễ cài đặt trên máy mọi thành viên, cấu trúc module rõ ràng giúp cả nhóm đọc hiểu nhanh và chia việc độc lập sau này, đáp ứng tốt quy mô một trường đại học.
2. **Cách B — Modular Monolith + Redis + Hangfire:**
   - Thêm container Redis (OTP TTL, Rate Limit phân tán, SignalR Backplane) và Hangfire Dashboard cho job nền.
   - **Lý do không chọn:** Tăng độ phức tạp cấu hình Docker, tài nguyên máy và chi phí debug/test vượt mức cần thiết cho quy mô 1 instance API.

---

## 4. Kiến Trúc Tổng Thể & Phân Rã Module

```mermaid
flowchart LR
    FE["Next.js 16 + DTHU Kit\n(Responsive Web App)"]
    API["CongNgheWeb.API (.NET 10)\nREST API + SignalR Hub + BackgroundService"]
    DB[("Supabase PostgreSQL\nEF Core + Dapper")]
    STORAGE[("Supabase Storage\n1 Bucket: ctxh-storage\n(avatars/, covers/, evidences/)")]
    SMTP["SMTP Mail Server\n(OTP Reset Password)"]
    GMAP["Google Maps JS API\n(MapPicker - lọc POI)"]

    FE <-->|"REST /api/v1/* (JWT)"| API
    FE <-->|"WebSocket /hubs/ctxh (SignalR)"| API
    FE -->|"Chọn tọa độ & bán kính"| GMAP
    API <-->|"EF Core (Write) + Dapper (Read)"| DB
    API <-->|"Upload / Signed URL"| STORAGE
    API -->|"Gửi OTP 5 phút"| SMTP
```

Hệ thống được chia thành **9 Module nghiệp vụ** rõ ràng (ánh xạ nhất quán từ Backend đến Frontend):

| # | Module | Trách nhiệm chính |
| :--- | :--- | :--- |
| 1 | **Auth** | Đăng nhập (Email/MSSV), JWT Access + Refresh Token, bắt buộc đổi mật khẩu lần đầu, đổi mật khẩu (kiểm tra độ mạnh), quên mật khẩu + OTP Email (5 phút, Rate Limit 5/phút). |
| 2 | **Users** | Quản lý hồ sơ cá nhân, Admin tạo lẻ & import hàng loạt Excel/CSV theo lớp (`<MSSV>@<MãKhoa>` hoặc ngẫu nhiên mạnh), chỉnh sửa đầy đủ thông tin, khóa/mở khóa, reset mật khẩu, xóa mềm. |
| 3 | **Roles & Permissions** | Dynamic RBAC: quản lý Role (4 vai trò mặc định + tùy biến), ma trận Permission theo `Module.Action`, kiểm tra phạm vi dữ liệu theo Khoa / Trường. |
| 4 | **Catalogs** | Quản lý danh mục: Khoa (`Faculties`), Lớp (`Classes`), Khóa học (`Cohorts`), Học kỳ / Năm học (`Semesters`), Loại hoạt động (`ActivityCategories`). |
| 5 | **Activities** | CRUD hoạt động, tọa độ & bán kính GPS (Google Maps), hoạt động bắt buộc / không bắt buộc, quy trình duyệt (Cán bộ → Chờ duyệt; BTC/Admin → Không cần duyệt), vòng đời trạng thái, chặn xóa hoạt động đã kết thúc & tự động lưu trữ. |
| 6 | **Registrations** | Tự động gán sinh viên cho hoạt động bắt buộc; đăng ký có Whitelist (mở sớm / suất riêng) & Waitlist; chặn trùng khung giờ; chống vượt slot; hủy tự do khi còn mở đăng ký & quy trình xin duyệt hủy sau khi đóng; xuất danh sách Excel. |
| 7 | **Attendance & GPS** | Nút điểm danh chính real-time qua SignalR; kiểm tra bán kính hợp lệ (Haversine) + so cụm vị trí người tham gia (phát hiện lệch >100m → bất thường); cơ chế tự động tạo phiên điểm danh chờ duyệt nếu BTC quên mở; điểm danh dự phòng (thủ công/QR); khiếu nại minh chứng; tự động cộng ngày CTXH sau khi kết thúc; cảnh báo vắng mặt. |
| 8 | **Notifications** | Thông báo in-app lưu DB và đẩy real-time qua SignalR (mở điểm danh, duyệt hoạt động, hoạt động bắt buộc, hủy trùng giờ, cộng ngày CTXH, kết quả khiếu nại). |
| 9 | **Reports & Audit** | Dashboard tổng quan (tỷ lệ đạt 8.0 ngày CTXH, hoạt động theo tháng/học kỳ), xuất báo cáo tổng hợp Excel/PDF theo Lớp/Khoa/Sinh viên, và Nhật ký hệ thống (`AuditLogs`). |

---

## 5. Thiết Kế Cơ Sở Dữ Liệu (PostgreSQL)

> **Quy ước chung:** Khóa chính dùng `UUID` (`Guid`), mốc thời gian dùng `timestamptz` (UTC), số ngày CTXH dùng `numeric(4,1)` (`decimal`). Dữ liệu người dùng dùng xóa mềm (`is_deleted`, `deleted_at`); riêng `activities` đã kết thúc **cấm xóa ở tầng ứng dụng lẫn quy tắc nghiệp vụ**, chỉ chuyển cờ `is_archived = true`.

```mermaid
erDiagram
    faculties ||--o{ classes : has
    cohorts ||--o{ classes : has
    faculties ||--o{ users : belongs_to
    classes ||--o{ users : contains
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned_to
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : mapped_to

    faculties ||--o{ activities : organizes
    semesters ||--o{ activities : in_term
    activity_categories ||--o{ activities : categorizes
    activities ||--o{ activity_whitelists : prioritizes
    activities ||--o{ activity_registrations : receives
    users ||--o{ activity_registrations : registers

    activities ||--o{ attendance_sessions : opens
    attendance_sessions ||--o{ attendance_records : logs
    users ||--o{ attendance_records : checks_in
    attendance_records ||--o{ attendance_appeals : disputes
    users ||--o{ social_work_ledger : earns
    activities ||--o{ social_work_ledger : awards
```

### Danh sách đầy đủ 21 bảng cốt lõi & Ràng buộc PostgreSQL
> **Quy ước bảo toàn & khóa duy nhất (PostgreSQL 15+):**
> - `users`: Dùng **Partial Unique Index** `WHERE is_deleted = false` cho `email` và `student_code` để tài khoản đã xóa mềm không chặn tạo lại tài khoản hợp lệ.
> - `user_roles`: Dùng surrogate PK `id` (`UUID`) + `UNIQUE NULLS NOT DISTINCT (user_id, role_id, faculty_id)` để xử lý chuẩn trường hợp `faculty_id IS NULL`.
> - `social_work_ledger`: Dùng **Partial Unique Index** `UNIQUE (user_id, activity_id) WHERE entry_type IN ('ACTIVITY_COMPLETED', 'APPEAL_APPROVED')` — cho phép tồn tại bản ghi `ABSENT_WARNING` rồi sau đó vẫn cộng được `APPEAL_APPROVED` (đồng thời đánh dấu thu hồi cảnh báo), nhưng tuyệt đối không cộng trùng ngày CTXH.

1. **Nhóm Danh mục (`Catalogs` — 5 bảng):**
   - `faculties` (`id`, `code` UNIQUE case-insensitive, `name`, `is_active`)
   - `cohorts` (`id`, `code` UNIQUE, `name`, `admission_year`)
   - `classes` (`id`, `code` UNIQUE, `name`, `faculty_id`, `cohort_id`)
   - `semesters` (`id`, `name`, `academic_year`, `start_date`, `end_date`, `is_current` — Partial Unique Index `WHERE is_current = true`)
   - `activity_categories` (`id`, `name` UNIQUE, `description`)
2. **Nhóm Tài khoản & Dynamic RBAC (`Auth`, `Users`, `Roles` — 7 bảng):**
   - `users` (`id`, `student_code` NULLABLE, `email`, `password_hash`, `full_name`, `avatar_url`, `phone`, `address`, `faculty_id`, `class_id`, `cohort_id`, `must_change_password`, `is_locked`, `is_deleted`, `deleted_at`, `created_at`)
   - `roles` (`id`, `code` UNIQUE: `ADMIN`, `ORGANIZER`, `STAFF`, `STUDENT`, `name`, `scope_type`: `SCHOOL` | `FACULTY` | `EXTERNAL` | `SELF`, `is_system`)
   - `permissions` (`id`, `code` UNIQUE, `module`, `description`)
   - `user_roles` (`id` PK, `user_id`, `role_id`, `faculty_id` NULLABLE, `UNIQUE NULLS NOT DISTINCT (user_id, role_id, faculty_id)`)
   - `role_permissions` (`role_id`, `permission_id`, PK `(role_id, permission_id)`)
   - `refresh_tokens` (`id`, `user_id`, `token_hash`, `expires_at`, `revoked_at`, `created_at`)
   - `password_reset_otps` (`id`, `user_id`, `otp_hash`, `expires_at`, `attempts`, `is_used`, `created_at`)
3. **Nhóm Hoạt động & Đăng ký (`Activities`, `Registrations` — 3 bảng):**
   - `activities` (`id`, `title`, `description`, `cover_image_url`, `faculty_id` NULLABLE, `organizer_unit_name`, `semester_id`, `category_id`, `location_name`, `latitude`, `longitude`, `geofence_radius_meters`, `start_time`, `end_time`, `registration_open_at`, `registration_close_at`, `max_participants`, `social_work_days` `numeric(4,1)`, `is_mandatory`, `target_scope` JSONB, `status`: `DRAFT` | `PENDING` | `REJECTED` | `UPCOMING` | `REGISTRATION_OPEN` | `REGISTRATION_CLOSED` | `IN_PROGRESS` | `ENDED` | `CANCELLED`, `rejection_reason` NULLABLE, `cancellation_reason` NULLABLE, `is_archived`, `archived_at`, `created_by`, `approved_by`, `approved_at`, `created_at`)
   - `activity_whitelists` (`id`, `activity_id`, `rule_type`: `COHORT` | `FACULTY` | `ROLE` | `USER`, `target_value`, `early_access_start_at`, `is_separate_quota`, `separate_quota_limit` NULLABLE)
   - `activity_registrations` (`id`, `activity_id`, `user_id`, `registration_type`: `NORMAL` | `MANDATORY` | `WHITELIST_SEPARATE`, `status`: `REGISTERED` | `WAITLISTED` | `CANCEL_PENDING` | `CANCELLED` | `EXCUSED` | `COMPLETED` | `ABSENT`, `cancel_reason`, `cancel_evidence_urls` JSONB, `cancel_reviewer_note` NULLABLE, `cancel_reviewed_by`, `registered_at`, UNIQUE `(activity_id, user_id)`)
4. **Nhóm Điểm danh, Khiếu nại & Sổ Ngày CTXH (`Attendance` — 4 bảng):**
   - `attendance_sessions` (`id`, `activity_id`, `session_type`: `MAIN_ATTENDANCE` | `AUTO_FALLBACK` | `MANUAL` | `QR`, `opened_at`, `expires_at` NULLABLE, `closed_at` NULLABLE, `requires_organizer_approval`, `triggered_by`, `qr_token` NULLABLE)
   - `attendance_records` (`id`, `session_id`, `activity_id`, `user_id`, `method`: `GPS_BUTTON` | `AUTO_FALLBACK` | `MANUAL` | `QR` | `EVIDENCE`, `latitude`, `longitude`, `distance_to_venue_m`, `distance_to_cluster_m`, `status`: `VALID` | `ANOMALY_PENDING` | `PENDING_APPROVAL` | `APPROVED` | `REJECTED`, `anomaly_reason`, `reviewer_note` NULLABLE, `checked_at`, `reviewed_by`, `reviewed_at` NULLABLE)
   - `attendance_appeals` (`id`, `attendance_record_id` NULLABLE, `activity_id`, `user_id`, `reason`, `evidence_urls` JSONB, `status`: `PENDING` | `APPROVED` | `REJECTED`, `reviewer_note`, `reviewed_by`, `created_at`)
   - `social_work_ledger` (`id`, `user_id`, `activity_id`, `days_awarded` `numeric(4,1)`, `entry_type`: `ACTIVITY_COMPLETED` | `APPEAL_APPROVED` | `ABSENT_WARNING`, `is_revoked` DEFAULT false, `note`, `created_at`)
5. **Nhóm Thông báo & Nhật ký (`Notifications`, `Audit` — 2 bảng):**
   - `notifications` (`id`, `user_id`, `type`, `title`, `content`, `reference_id`, `is_read`, `created_at`)
   - `audit_logs` (`id`, `actor_id`, `action`, `entity_name`, `entity_id`, `before_data` JSONB, `after_data` JSONB, `ip_address`, `created_at`)

### Bảng Mã Permission Chuẩn (Dynamic RBAC — Dùng Thống Nhất Cho Toàn Bộ Plan 0–7)
> **Cơ chế hiệu lực tức thì:** Không nhúng `permissions[]` vào JWT claim (tránh trễ tới 120 phút khi đổi quyền hoặc khóa/xóa tài khoản). `PermissionAuthorizationHandler` đọc trạng thái tài khoản (`is_locked`, `is_deleted`, `must_change_password`) và tập quyền/phạm vi Khoa từ **`IMemoryCache` (TTL 2 phút)**, đồng thời **xóa cache ngay lập tức** khi Admin sửa Role/Permission hoặc khóa/xóa user.

- `roles.manage` — Quản lý vai trò, ma trận quyền & gán vai trò cho user.
- `catalogs.manage` — Quản lý danh mục Khoa, Lớp, Khóa, Học kỳ, Loại hoạt động.
- `users.manage` — Xem, tạo lẻ, sửa, khóa/mở khóa, reset mật khẩu, xóa mềm tài khoản.
- `users.import` — Import tài khoản sinh viên hàng loạt từ Excel/CSV.
- `activities.view` / `activities.create` / `activities.manage` / `activities.approve` — Xem, tạo, sửa/hủy/quản lý và duyệt hoạt động theo phạm vi Khoa/Trường/External.
- `registrations.create` / `registrations.manage` — SV đăng ký/hủy; Cán bộ/BTC/Admin quản lý danh sách, loại SV kèm lý do, duyệt đơn xin hủy/xin phép, xuất Excel.
- `attendance.checkin` / `attendance.manage` — SV điểm danh & gửi khiếu nại; Cán bộ/BTC/Admin mở/đóng phiên, điểm danh thủ công, duyệt `AUTO_FALLBACK`, xử lý bất thường & khiếu nại.
- `reports.view` / `reports.export` — Xem Dashboard & xuất báo cáo Excel/PDF theo phạm vi Khoa/Trường/External.
- `audit.view` — Tra cứu nhật ký hệ thống (`audit_logs`).

---

## 6. Thiết Kế API & Real-Time (RESTful + SignalR)

### 6.1. Quy ước RESTful API
- Base URL: `/api/v1/...`, dùng **danh từ số nhiều** (`users`, `roles`, `permissions`, `faculties`, `classes`, `cohorts`, `semesters`, `activities`, `registrations`, `attendance-sessions`, `appeals`, `notifications`, `reports`, `audit-logs`).
- Mọi endpoint danh sách hỗ trợ chuẩn query: `page`, `pageSize`, `search`, `sortBy`, `sortOrder` và filter theo từng tài nguyên.
- Mọi lỗi trả về chuẩn RFC 7807 **`ProblemDetails`** với HTTP status code chính xác (`400`, `401`, `403`, `404`, `409 Conflict` cho trùng giờ/hết slot, `429 Too Many Requests` cho Rate Limit).

### 6.2. Các nhóm Endpoint chính
- **Auth (`/api/v1/auth`):** `POST /login`, `POST /refresh`, `POST /logout`, `POST /change-password`, `POST /forgot-password/otp`, `POST /reset-password`.
- **Users (`/api/v1/users`):** `GET /me`, `PATCH /me`, `GET /me/social-work-summary` (tiến độ `X / 8.0` + lịch sử kiểu trận đấu), `GET /`, `POST /`, `POST /import` (Excel/CSV), `PUT /{id}`, `PATCH /{id}/lock`, `POST /{id}/reset-password`, `DELETE /{id}` (soft delete).
- **Dynamic RBAC (`/api/v1/roles`, `/api/v1/permissions`):** CRUD roles, `PUT /roles/{id}/permissions`, `PUT /users/{id}/roles`.
- **Catalogs:** CRUD cho `/faculties`, `/classes`, `/cohorts`, `/semesters`, `/activity-categories`.
- **Activities (`/api/v1/activities`):** CRUD (chặn `DELETE` nếu đã kết thúc), `POST /{id}/submit`, `POST /{id}/approve`, `POST /{id}/reject`, `POST /{id}/cancel`, `GET /archived`.
- **Registrations & Whitelists (`/api/v1/activities/{id}/registrations`, `/whitelists`):** `POST /` (đăng ký), `DELETE /me` (hủy tự do khi còn mở), `DELETE /{regId}` (BTC/Cán bộ/Admin loại SV kèm lý do), `POST /me/cancel-request` (xin hủy sau hạn / xin phép vắng bắt buộc đến `end_time + 24h`), `PATCH /{regId}/cancel-review`, `GET /` (danh sách), `GET /export` (Excel), `GET/PUT /api/v1/activities/{id}/whitelists`.
- **Attendance & Appeals:** `GET/POST /api/v1/activities/{id}/attendance-sessions`, `POST /api/v1/attendance-sessions/{sid}/close` (chạy lại `AnalyzeCluster` toàn phiên), `POST /api/v1/attendance-sessions/{sid}/check-in`, `POST /api/v1/attendance-sessions/{sid}/approve-auto`, `GET /api/v1/activities/{id}/attendance-records`, `POST /api/v1/activities/{id}/attendance-records/manual`, `GET /api/v1/activities/{id}/attendance-records/anomalies`, `PATCH /api/v1/attendance-records/{rid}/review`, `GET/POST /api/v1/activities/{id}/appeals`, `PATCH /api/v1/appeals/{aid}/review`.
- **Files (`/api/v1/files`):** `POST /upload` (validate MIME/dung lượng, tải lên **Supabase Storage** vào 1 bucket duy nhất `ctxh-storage` theo thư mục `avatars/`, `covers/`, `evidences/`), `GET /signed-url` (kiểm tra JWT & quyền sở hữu/quyền duyệt trước khi cấp **Signed URL ngắn hạn** từ Supabase Storage).
- **Notifications, Reports & Audit:** `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{id}/read`, `GET /api/v1/reports/dashboard`, `GET /api/v1/reports/social-work/export?format=xlsx|pdf`, `GET /api/v1/audit-logs`.

### 6.3. SignalR Hub (`/hubs/ctxh` — xác thực JWT)
- **Groups tự động:** `user:{userId}` (thông báo cá nhân), `activity:{activityId}` (người đang xem/tham gia hoạt động), `faculty:{facultyId}` (cán bộ/BTC của khoa).
- **Sự kiện đẩy từ Server → Client:**
  - `ActivitySlotsUpdated(activityId, registeredCount, maxParticipants, waitlistCount)` — cập nhật slot đăng ký theo thời gian thực.
  - `AttendanceSessionOpened(activityId, sessionId, sessionType, expiresAt)` — bật ngay nút **Điểm danh** trên máy sinh viên.
  - `AttendanceSessionClosed(activityId, sessionId)` — đóng nút điểm danh.
  - `NotificationReceived(notification)` — cập nhật chuông thông báo in-app tức thì.
  - `ActivityStatusChanged(activityId, newStatus)` — đồng bộ trạng thái hoạt động.

---

## 7. Các Luồng Nghiệp Vụ & Thuật Toán Trọng Tâm

### 7.1. Cấp Tài Khoản Hàng Loạt & Đổi Mật Khẩu Lần Đầu
1. Admin tải lên file Excel/CSV danh sách sinh viên theo lớp, chọn chế độ mật khẩu mặc định: `<MSSV>@<MãKhoa>` (ví dụ `00234xxxxx@Cnkt`) hoặc mật khẩu ngẫu nhiên đủ mạnh.
2. Hệ thống validate trùng MSSV/Email, băm mật khẩu bằng **BCrypt**, đặt `must_change_password = true`, trả về báo cáo kết quả import (và file danh sách tài khoản/mật khẩu tạm nếu chọn chế độ ngẫu nhiên).
3. Khi sinh viên đăng nhập lần đầu, JWT trả về kèm claim `must_change_password = true`; middleware chỉ cho phép gọi `POST /api/v1/auth/change-password` (kiểm tra đủ chữ hoa, chữ thường, số, ký tự đặc biệt) cho đến khi đổi xong.

### 7.2. Phân Quyền Duyệt Hoạt Động & Phạm Vi Dữ Liệu (Dynamic RBAC)
- **Quyền tạo & duyệt hoạt động:**
  - **Ban tổ chức (Organizer)** (bao gồm cấp Khoa, cấp Trường và đơn vị bên ngoài) và **Admin**: tạo hoạt động được **công bố thẳng không cần duyệt**.
  - **Cán bộ (Staff)** thuộc Khoa A: tạo hoạt động vào trạng thái `PENDING` → được duyệt bởi **BTC thuộc Khoa A**, **BTC cấp Trường**, hoặc **Admin**.
  - Hoạt động bị `REJECTED` có thể được chỉnh sửa và gửi duyệt lại (`PENDING`). Hoạt động `UPCOMING` / `REGISTRATION_OPEN` được phép chỉnh sửa hoặc hủy (tự động gửi thông báo cho sinh viên đã đăng ký), nhưng khóa sửa `social_work_days` và khung giờ khi đã `IN_PROGRESS` / `ENDED`.
- **Phạm vi dữ liệu:** `user_roles` là quan hệ nhiều-nhiều (một tài khoản có nhiều vai trò sẽ **hợp nhất (union)** quyền và phạm vi trong mỗi request). BTC đơn vị bên ngoài (`EXTERNAL`) chỉ quản lý các hoạt động do chính mình tạo (`created_by`); Cán bộ/BTC Khoa A chỉ quản lý hoạt động thuộc Khoa A; BTC cấp Trường và Admin quản lý toàn trường.

### 7.3. Đăng Ký Hoạt Động (Concurrency + Trùng Giờ + Whitelist/Waitlist + Bắt Buộc)
1. **Hoạt động bắt buộc (`is_mandatory = true`):**
   - Ngay khi hoạt động được công bố (và khi có sinh viên mới được tạo/import vào `target_scope` trước `start_time`), hệ thống tự động tạo `activity_registrations` (`registration_type = MANDATORY`, `status = REGISTERED`) và đẩy thông báo SignalR.
   - **Xử lý trùng giờ:** Nếu sinh viên đã đăng ký một hoạt động **không bắt buộc** trùng khung giờ trước đó → hệ thống **tự động hủy** đăng ký hoạt động không bắt buộc (kèm thông báo SignalR) để ưu tiên hoạt động bắt buộc.
   - **Xin phép hủy / vắng mặt:** Sinh viên được gửi đơn xin hủy/vắng kèm **lý do + minh chứng** trong khoảng thời gian **từ trước khi diễn ra cho đến tối đa 24 giờ sau khi hoạt động kết thúc (`end_time + 24h`)**; khi được Cán bộ/BTC/Admin duyệt sẽ chuyển `status = EXCUSED` (không bị đánh đỏ/cảnh báo).
2. **Hoạt động không bắt buộc (`is_mandatory = false`):**
   - `target_scope` quy định ai được phép đăng ký (mọi sinh viên đều xem được thông tin hoạt động, nhưng chỉ đúng đối tượng mới đăng ký được).
   - Mở transaction PostgreSQL, thực hiện khóa hàng `SELECT ... FROM activities WHERE id = @id FOR UPDATE` để chống race condition vượt slot.
   - Kiểm tra thời gian đăng ký: nếu đang trong khung `early_access_start_at` → chỉ cho phép đối tượng thuộc `activity_whitelists`.
   - Kiểm tra trùng lịch: truy vấn xem sinh viên có hoạt động `REGISTERED` khác giao khung `[start_time, end_time]` không → nếu có trả `409 Conflict`.
   - Nếu thuộc suất riêng (`is_separate_quota = true`): cho đăng ký không tính vào `max_participants` (có kiểm tra `separate_quota_limit` nếu có cấu hình).
   - Nếu còn slot (`registered_count < max_participants`): tạo `REGISTERED`. Nếu hết slot: tạo `WAITLISTED` (tự động đôn lên theo thứ tự FIFO khi có người hủy **trong thời gian còn mở đăng ký** và gửi thông báo SignalR; sau khi đã đóng đăng ký, đơn xin hủy được duyệt sẽ không tự động đôn Waitlist).
   - Commit transaction và phát sự kiện SignalR `ActivitySlotsUpdated`.

### 7.4. Điểm Danh GPS Chính, Dự Phòng Tự Động & Phát Hiện Bất Thường (So Cụm > 100m)
> **Bỏ đợt kiểm tra GPS giữa giờ** (tránh bất tiện cho các hoạt động tình nguyện/tiếp sức mùa thi không sử dụng được điện thoại). Hệ thống chỉ sử dụng **1 phiên điểm danh chính (`MAIN_ATTENDANCE`)** kết hợp kiểm tra vị trí thông minh.

1. **Mở điểm danh chính:** Khi Cán bộ/BTC/Admin bấm **Mở điểm danh**, API tạo `attendance_sessions` (`MAIN_ATTENDANCE`) và phát `AttendanceSessionOpened` qua SignalR để hiện **nút Điểm danh** trên máy sinh viên.
2. **Kiểm tra GPS & So cụm khi sinh viên bấm nút:**
   - **Bước 1 — Bán kính địa điểm:** Tính khoảng cách Haversine `distance_to_venue_m` tới tọa độ hoạt động. Nếu vượt `geofence_radius_meters` → đánh dấu `ANOMALY_PENDING` (`OUT_OF_VENUE_RADIUS`).
   - **Bước 2 — So cụm vị trí người tham gia (Cluster Outlier Detection):** Khi có đủ mẫu (`>= 5` sinh viên) và khi đóng phiên, tính **tâm cụm vững (coordinate-wise median `(median_lat, median_lng)`)** và khoảng cách Haversine `distance_to_cluster_m`. Nếu `distance_to_cluster_m > 100m` → đánh dấu `ANOMALY_PENDING` (`CLUSTER_OUTLIER (>100m)`).
3. **Điểm danh dự phòng (Fallback):**
   - **QR Code / Thủ công:** BTC có thể tick thủ công hoặc hiển thị mã QR tĩnh theo phiên để dự phòng khi thiết bị SV lỗi GPS (quét QR bỏ qua bước kiểm tra GPS và ghi nhận `VALID`).
   - **Cơ chế điểm danh tự động khi BTC quên mở phiên (`AUTO_FALLBACK`):** Nếu đến `end_time` mà hoạt động **chưa có bất kỳ phiên điểm danh nào** (và chưa có điểm danh thủ công), `BackgroundService` tự động tạo 1 phiên `AUTO_FALLBACK` (`requires_organizer_approval = true`), ghi nhận toàn bộ sinh viên đã đăng ký ở trạng thái **`PENDING_APPROVAL`** (chưa cộng ngày CTXH) và gửi thông báo nhắc BTC/Admin vào kiểm tra, bấm duyệt chốt.
4. **Chốt cộng ngày CTXH & Khiếu nại:**
   - Với bản ghi `VALID` ở phiên điểm danh chính: tự động ghi vào `social_work_ledger` (`+social_work_days`), chuyển đăng ký sang `COMPLETED` sau khi hoạt động kết thúc.
   - Với bản ghi `ANOMALY_PENDING` hoặc `PENDING_APPROVAL`: giữ nguyên chờ Cán bộ/BTC/Admin xử lý; chỉ cộng ngày khi được duyệt.
   - Chỉ sinh viên **không có bản ghi điểm danh** mới chuyển `ABSENT` (và ghi `ABSENT_WARNING` hiển thị **màu đỏ** trong hồ sơ). Trường hợp sinh viên có tham gia tại địa điểm nhưng quên bấm điểm danh vẫn được gửi **khiếu nại kèm minh chứng** (và đối chiếu tọa độ GPS nếu có ghi nhận) để BTC xét duyệt bổ sung.

### 7.5. Tự Động Lưu Trữ Hoạt Động Đã Kết Thúc
- API chặn hoàn toàn thao tác `DELETE` đối với hoạt động ở trạng thái `ENDED` (trả `409 Conflict`).
- `BackgroundService` chạy hàng ngày tự động gắn `is_archived = true`, `archived_at = NOW()` cho các hoạt động đã kết thúc quá số ngày cấu hình (đề xuất mặc định **30 ngày**, cấu hình được trong `appsettings.json`), ẩn khỏi danh sách hoạt động chính nhưng luôn xem lại được qua tab/trang **Kho lưu trữ**.

### 7.6. Lưu Trữ Tệp Tin (Supabase Storage — 1 Bucket Chia Thư Mục)
- Toàn bộ tệp tải lên được lưu trên **1 bucket duy nhất** trên **Supabase Storage** (tên bucket: `ctxh-storage`, chế độ Private để đảm bảo bảo mật đồng nhất) và tổ chức thành các thư mục rõ ràng:
  - `avatars/{userId}/...` — ảnh đại diện người dùng.
  - `covers/{activityId}/...` — ảnh bìa hoạt động.
  - `evidences/{activityId}/{userId}/...` — ảnh/tài liệu minh chứng khiếu nại điểm danh (`evidence_urls`) và đơn xin phép hủy/vắng (`cancel_evidence_urls`).
- Backend thực hiện validate MIME type & dung lượng khi upload qua `POST /api/v1/files/upload` (dùng Supabase Service Key ở phía server, không lộ key ra Frontend).
- Khi truy cập tệp trong `evidences/`, API bắt buộc kiểm tra JWT + quyền (chỉ sinh viên sở hữu hoặc Cán bộ/BTC/Admin có quyền duyệt) rồi mới cấp **Signed URL ngắn hạn** (mặc định hết hạn sau 5 phút). Với `avatars/` và `covers/`, có thể cấp Signed URL thời hạn dài hơn hoặc mở policy chỉ đọc công khai theo prefix thư mục trên Supabase Storage.

---

## 8. Thiết Kế Frontend (Next.js 16 + DTHU Kit)

- **Nguyên tắc thị giác bắt buộc:** Dùng các components, blocks, templates từ **DTHU Kit** (`dthu-ui` MCP), thiết kế **Responsive** (mobile-first cho luồng sinh viên bấm nút điểm danh trên điện thoại), **tuyệt đối không dùng Gradient** (chỉ dùng màu phẳng, độ tương phản rõ ràng).
- **Cấu trúc trang (App Router):**
  - `/login`, `/forgot-password`, `/force-change-password` — Luồng xác thực (không có `/register`).
  - `/` — Trang chủ (hoạt động nổi bật, tin tức/quy định CTXH).
  - `/activities`, `/activities/[id]` — Danh sách hoạt động (lọc/tìm kiếm/phân trang/kho lưu trữ), chi tiết hoạt động, nút Đăng ký/Hủy, nút Điểm danh real-time (SignalR) và khu vực gửi Khiếu nại minh chứng.
  - `/profile` — Hồ sơ sinh viên: thông tin cá nhân, thanh tiến độ `X / 8.0 ngày CTXH`, **Lịch sử tham gia kiểu trận đấu** (thẻ xanh hoàn thành / thẻ đỏ vắng mặt có cảnh báo), và **mục điều hướng vào Trang Quản trị** (chỉ hiện với tài khoản có quyền quản trị).
  - `/admin/*` — Khu vực quản trị (lọc menu động theo Permission của Dynamic RBAC): Dashboard, Quản lý Người dùng & Import Excel, Quản lý Role/Permission, Quản lý Danh mục, Quản lý & Duyệt Hoạt động (kèm `MapPicker`), Điều khiển Điểm danh & Xử lý bất thường/khiếu nại, Báo cáo Excel/PDF, Audit Log.

---

## 9. Chiến Lược Kiểm Thử (Testing Strategy)

- **Backend Unit Tests (`xUnit + Moq`):** Bắt buộc kiểm thử thực chất các quy tắc biên:
  - Đăng ký đồng thời vào slot cuối cùng (không bao giờ vượt `max_participants`).
  - Chặn đăng ký 2 hoạt động trùng khung giờ & ưu tiên Whitelist / tự động gán hoạt động bắt buộc.
  - Thuật toán tính khoảng cách Haversine & phát hiện GPS outlier `> 100m` so với tâm cụm median (không bị kéo lệch khi có 1–2 điểm giả mạo ở xa).
  - Quy tắc OTP (hết hạn sau 5 phút, Rate Limit 5 lần/phút), kiểm tra độ mạnh mật khẩu & bắt buộc đổi mật khẩu lần đầu.
  - Dynamic RBAC & cách ly phạm vi Khoa (Cán bộ Khoa A bị chặn `403` khi thao tác hoạt động Khoa B).
  - Chặn xóa hoạt động đã kết thúc & không cộng trùng ngày CTXH trong `social_work_ledger`.
- **Backend Integration Tests:** Kiểm thử end-to-end luồng Auth, Registration, Attendance trên PostgreSQL thật.
- **Frontend Verification:** `pnpm lint`, `pnpm build`, kiểm tra responsive & luồng thực tế trên trình duyệt bằng Chrome DevTools.

---

## 10. Các Chi Tiết Để Mở Cho Giai Đoạn Lập Kế Hoạch (Left to the Builder)

Các thông số mặc định sau do kiến trúc sư đề xuất (có thể điều chỉnh khi lập kế hoạch triển khai):
- Thời gian tự động ẩn hoạt động đã kết thúc vào Kho lưu trữ: mặc định **30 ngày** (cấu hình qua biến môi trường).
- Số mẫu tối thiểu để kích hoạt thuật toán so cụm GPS: mặc định **`>= 5` sinh viên** (nếu ít hơn chỉ kiểm tra theo bán kính địa điểm).
- Thời gian tồn tại Access Token (`120 phút`) và Refresh Token (`7 ngày`) theo `.env.example`.
- Định dạng cột chi tiết của template Excel import sinh viên và báo cáo xuất Excel/PDF sẽ chốt cụ thể trong Implementation Plan của module `Users` và `Reports`.
