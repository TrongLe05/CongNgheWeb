# Plan 7: Dashboard Thống Kê, Báo Cáo Excel/PDF & Nhật Ký Hệ Thống (Audit Log) (Song Song)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện phân hệ **Dashboard tổng quan** (số sinh viên, hoạt động theo tháng/học kỳ, tỷ lệ tham gia, tỷ lệ sinh viên đạt / chưa đạt 8.0 ngày CTXH), **Xuất báo cáo tổng hợp Excel/PDF** theo Lớp / Khoa / Sinh viên bằng **Dapper**, và **Nhật ký hệ thống (Audit Log)** ghi nhận đầy đủ các thao tác nhạy cảm.

**Architecture:** Độc lập hoàn toàn bằng cách triển khai `EfAuditWriter` thay thế no-op `IAuditWriter` từ Plan 0, dùng **Dapper** cho toàn bộ truy vấn thống kê & báo cáo lớn trong `Application/Features/Reports`, xuất Excel bằng **ClosedXML** và PDF bằng **QuestPDF**, và cắm giao diện vào `/admin/reports`, `/admin/audit-logs`, và Dashboard `/admin`.

**Tech Stack:** .NET 10, Dapper, ClosedXML (Excel), QuestPDF (PDF), xUnit + Moq, Next.js 16, DTHU Kit (`dthu-ui`).

**Spec:** [`Ke_hoach/2026-12-27-ctxh-system-design.md`](../../2026-12-27-ctxh-system-design.md)

## Global Constraints
- Toàn bộ truy vấn tổng hợp Dashboard & Báo cáo dùng **Dapper** trên PostgreSQL để tối ưu hiệu năng.
- **Tách rõ số ngày theo học kỳ và tích lũy toàn khóa:** Báo cáo trả đồng thời `semesterDays` (theo `semesterId` nếu lọc) và `cumulativeTotalDays` (tổng toàn khóa, `isCompleted = cumulativeTotalDays >= 8.0m`).
- **Lọc chặt tập sinh viên:** Mọi truy vấn thống kê/báo cáo sinh viên bắt buộc lọc `u.is_deleted = false` và chỉ lấy tài khoản có vai trò `STUDENT` (không đếm nhầm Admin/Staff/Organizer hay user đã xóa mềm).
- **Tôn trọng phạm vi dữ liệu:** Cán bộ / BTC Khoa A chỉ xem & xuất báo cáo thuộc Khoa A; BTC đơn vị bên ngoài (`EXTERNAL`) chỉ xem thống kê cho các hoạt động do mình tạo (`created_by`); Admin & BTC cấp Trường xem toàn trường.
- **Múi giờ & Font tiếng Việt:** Convert mốc UTC sang **`Asia/Ho_Chi_Minh` (`UTC+7`)** khi gom nhóm theo tháng và định dạng ngày trên báo cáo; cấu hình **`QuestPDF.Settings.License = LicenseType.Community`** và nhúng sẵn file font `.ttf` tiếng Việt (ví dụ `Roboto`/`NotoSans`) trong repo/Docker Linux để xuất PDF không lỗi dấu.
- Mọi thao tác quan trọng đều ghi vào `audit_logs` (lọc sạch `password`, `token`, `otp`).
- Frontend dùng DTHU Kit, Responsive, không dùng Gradient (kể cả trên biểu đồ Dashboard).

## Review Focus
- Cán bộ Khoa A gọi `GET /api/v1/reports/social-work/export?facultyId=<KhoaB>` phải bị từ chối `403 Forbidden`.
- Báo cáo Excel/PDF với tên tiếng Việt có dấu (UTF-8) phải hiển thị đúng font, không lỗi ký tự.
- `AuditLog` không bao giờ ghi `password_hash`, `otp_hash`, hoặc `token_hash` vào JSONB `before_data` / `after_data`.
- Sinh viên chưa tham gia hoạt động nào vẫn phải xuất hiện trong báo cáo lớp với tổng `0.0 / 8.0` ngày (dùng `LEFT JOIN`, không dùng `INNER JOIN`).
- File báo cáo trả về phải có đúng `Content-Type` và `Content-Disposition` (`attachment; filename="..."`).

---

### Task 1: Backend Audit Log Writer & Tra Cứu Nhật Ký (`/api/v1/audit-logs`)

**Files:**
- Create: `backend/CongNgheWeb.Infrastructure/Audit/EfAuditWriter.cs` (implement `IAuditWriter` từ Plan 0, tự động lọc bỏ các trường nhạy cảm như `password`, `token`, `otp`)
- Create: `backend/CongNgheWeb.Application/Features/Audit/Services/IAuditQueryService.cs`, `AuditQueryService.cs`
- Create: `backend/CongNgheWeb.API/Controllers/AuditLogsController.cs`
- Test: `backend/CongNgheWeb.UnitTest/Audit/AuditWriterTests.cs`

**Interfaces:**
- Produces: `IAuditWriter` triển khai thật, `GET /api/v1/audit-logs` (lọc theo `actorId`, `entityName`, `action`, khoảng thời gian, phân trang).

- [ ] **Step 1: Write failing unit tests for sanitizing sensitive fields (`passwordHash`, `otpHash`, `token`) trước khi lưu JSONB và lọc phân trang**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter AuditWriterTests` → Expected: FAIL.
- [ ] **Step 3: Implement `EfAuditWriter`, `AuditQueryService` (Dapper), và `AuditLogsController`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter AuditWriterTests` → Expected: PASS.

---

### Task 2: Backend Dashboard & Xuất Báo Cáo Excel/PDF (Dapper + ClosedXML + QuestPDF)

**Files:**
- Create: `backend/CongNgheWeb.Application/Features/Reports/DTOs/ReportDtos.cs`
- Create: `backend/CongNgheWeb.Application/Features/Reports/Services/IReportService.cs`, `ReportService.cs`
- Create: `backend/CongNgheWeb.Infrastructure/ImportExport/SocialWorkReportExporter.cs` (Excel via ClosedXML & PDF via QuestPDF — cấu hình `LicenseType.Community` + nhúng font `.ttf` tiếng Việt trong `Resources/Fonts/`)
- Create: `backend/CongNgheWeb.API/Controllers/ReportsController.cs`
- Test: `backend/CongNgheWeb.UnitTest/Reports/ReportServiceTests.cs`

**Interfaces:**
- Consumes: `IDbConnectionFactory` (Plan 0), `ICurrentUserService` (Plan 1).
- Produces:
  - `GET /api/v1/reports/dashboard` (lọc theo `semesterId`, `facultyId`)
  - `GET /api/v1/reports/social-work` (bảng tổng hợp có phân trang)
  - `GET /api/v1/reports/social-work/export?format=xlsx|pdf&facultyId=...&classId=...&semesterId=...&completionStatus=...`

- [ ] **Step 1: Write failing unit tests for Faculty scope enforcement (`403` khi Khoa A xin báo cáo Khoa B), tính đúng tỷ lệ đạt `>= 8.0` ngày bao gồm SV `0.0` ngày, và sinh byte array Excel/PDF hợp lệ**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter ReportServiceTests` → Expected: FAIL.
- [ ] **Step 3: Implement `ReportService` (Dapper), `SocialWorkReportExporter`, và `ReportsController`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter ReportServiceTests` → Expected: PASS.

---

### Task 3: Frontend — Admin Dashboard (`/admin`), Trang Báo Cáo (`/admin/reports`) & Nhật Ký (`/admin/audit-logs`)

**Files:**
- Create: `frontend/src/services/report-service.ts`, `audit-service.ts`
- Modify: `frontend/src/app/admin/page.tsx` (thay placeholder bằng KPI cards + biểu đồ phẳng không Gradient thống kê hoạt động theo tháng & tỷ lệ đạt 8.0 ngày CTXH)
- Create: `frontend/src/app/admin/reports/page.tsx` (lọc theo Khoa/Lớp/Học kỳ, xem trước bảng tổng hợp, nút tải Excel & PDF)
- Create: `frontend/src/app/admin/audit-logs/page.tsx` (bảng tra cứu nhật ký, xem diff `before_data` / `after_data`, lọc theo người thao tác/thời gian)

**Interfaces:**
- Consumes: `AdminShell` (Plan 1), `apiClient` (Plan 0), `/api/v1/reports/*`, `/api/v1/audit-logs`.

- [ ] **Step 1: Tạo `report-service.ts` và `audit-service.ts`**
- [ ] **Step 2: Hoàn thiện `/admin/page.tsx`, `/admin/reports/page.tsx`, và `/admin/audit-logs/page.tsx` dùng DTHU Kit, Responsive, không Gradient**
- [ ] **Step 3: Verify Frontend**
  Run: `cd frontend; pnpm lint; pnpm build` → Expected: PASS.
