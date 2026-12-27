# Báo Cáo Cốt Lõi — Kiểm Toán Tài Liệu `Docs/` & `Ke_hoach/`

> **Cập nhật gần nhất (Xác nhận hoàn tất):** 2026-12-27  
> **Phạm vi:** Toàn bộ 38 file trong `Docs/` và `Ke_hoach/`, đối chiếu với `AI/Rule/rule.md`, `.github/workflows/ci.yml` và `.env.example`.  
> **Tiến độ khắc phục:** 🟢 **100% ĐÃ HOÀN TẤT** (toàn bộ các lỗi gốc và 11 điểm sót đã được kiểm chứng đạt yêu cầu; bộ tài liệu sẵn sàng triển khai Plan 0).

---

## 1. Các Hạng Mục Đã Khắc Phục Đầy Đủ (✅)

- **Chốt nghiệp vụ gốc:** Đã thống nhất bỏ đợt kiểm tra GPS giữa giờ, bỏ Check-in/Check-out 2 lần, bỏ duyệt đăng ký từng người và giữ chức năng loại SV kèm lý do; đồng bộ `Docs/tong_hop.md` theo kiến trúc Supabase PostgreSQL + Supabase Storage.
- **CI/CD:** Đã sửa bug `frontend-ci` trong `.github/workflows/ci.yml` (`-f "package.json"` và pin `pnpm@12.18.0`).
- **Schema CSDL & Phân quyền:** Đã cập nhật đủ **21 bảng**, bổ sung đủ các cột thiếu (`rejection_reason`, `cancellation_reason`, `cancel_reviewer_note`, `reviewer_note`, `reviewed_at`, `expires_at`, `is_revoked`), dùng `UNIQUE NULLS NOT DISTINCT` cho `user_roles` và Partial Unique Index cho `users` & `social_work_ledger`; chốt bảng mã Permission chuẩn.
- **Plan 0–3:** Đã tách `FilesController` sang Plan 1; sửa trả token mới sau `change-password`; bỏ `permissions[]` khỏi JWT để dùng `IMemoryCache`; thống nhất `roleAssignments` và chuyển `PUT /users/{userId}/roles` sang `RolesController.cs`; validate `avatarUrl` prefix; thêm Magic Bytes, Rate Limit `/reset-password` + `maxAttempts = 5`, `UseForwardedHeaders`; mở `GET` Catalogs, thêm `GET /roles/{id}`, `GET /users/{id}`, `GET /users/import-template`; chuẩn hóa `PagedResult<T>`, `ProblemDetails`, `GET /health` và sửa toàn bộ broken links `../../...`.
- **Plan 4–7:** Đã sửa race condition Waitlist (`FOR UPDATE`, lặp FIFO) và tái kích hoạt `CANCELLED`; thêm endpoint đóng phiên điểm danh `POST /attendance-sessions/{sid}/close` kèm re-evaluate `AnalyzeCluster` toàn phiên; đổi sang RESTful số nhiều `/attendance-records/*` + bổ sung đủ API `GET` quản trị điểm danh; tách `semesterDays` vs `cumulativeTotalDays` và lọc `STUDENT` + `is_deleted = false` trong Plan 7; bổ sung Timezone `UTC+7`, `IAuditWriter`, QuestPDF (`LicenseType.Community` + font `.ttf`), `{id:guid}` và lệnh chạy `IntegrationTest` Plan 5.

---

## 2. Checklist 11 Điểm Sót / Mới Phát Sinh (Đã Hoàn Tất 11/11 ✅)

### A. Mức HIGH (Dễ gây lỗi build, deadlock hoặc đứt luồng khi code song song)

- [x] **H1 — Trùng interface `IMandatoryAssignmentService.cs` giữa Plan 0 và Plan 5:**
  - *Vị trí:* `Ke_hoach/plans/plan-5/plan-5-registrations-whitelist-waitlist.md:69`
  - *Vấn đề:* Ghi `Create: .../Features/Registrations/Services/IMandatoryAssignmentService.cs`, trùng với interface đã tạo ở Plan 0 (`Application/Common/Interfaces/IMandatoryAssignmentService.cs`).
  - *Cách sửa:* Bỏ `IMandatoryAssignmentService.cs` khỏi dòng `Create:` ở Plan 5; chỉ tạo `MandatoryAssignmentService.cs` triển khai interface từ Plan 0 và đăng ký DI thay cho bản no-op.

- [x] **H2 — Nguy cơ tái phát deadlock `403` trong 2 phút sau `change-password` (Plan 1):**
  - *Vị trí:* `Ke_hoach/plans/plan-1/plan-1-auth-home-admin-shell.md:43` vs `Ke_hoach/2026-12-27-ctxh-system-design.md:148`
  - *Vấn đề:* `PermissionAuthorizationHandler` đọc cả `must_change_password` từ `IMemoryCache (TTL 2 phút)`, nhưng `AuthService` (Plan 1 Task 1) chưa inject `IPermissionCacheInvalidator` để xóa cache ngay khi đổi mật khẩu xong.
  - *Cách sửa:* Thêm `IPermissionCacheInvalidator` vào `Consumes` của `AuthService` (Plan 1) để invalidate cache ngay trong `POST /auth/change-password`.

- [x] **H3 — Đứt gãy logic `end_time + 24h` & thu hồi `ABSENT_WARNING` giữa Plan 5 và Plan 6:**
  - *Vị trí:* `Ke_hoach/plans/plan-5/docs-api-plan-5.md:34-52`, `Ke_hoach/plans/plan-5/plan-5-registrations-whitelist-waitlist.md:15-24` vs `plan-6:20`
  - *Vấn đề:* Plan 6 yêu cầu khi duyệt `EXCUSED` thì tự động đặt `is_revoked = true` cho `ABSENT_WARNING`, nhưng `cancel-request` & `cancel-review` ở Plan 5 chưa cho phép nộp `cancel-request` khi worker đã đánh `ABSENT` (trong hạn `end_time + 24h`), chưa cập nhật `is_revoked = true`, và dòng 50 ghi cứng *"Nếu false → giữ REGISTERED"*.
  - *Cách sửa:* Cho phép gửi `cancel-request` đối với hoạt động bắt buộc trong hạn `end_time + 24h` kể cả khi đang `ABSENT`; duyệt `true` → `EXCUSED` + `is_revoked = true` cho `ABSENT_WARNING`; duyệt `false` → khôi phục trạng thái trước đó (`REGISTERED` hoặc `ABSENT`).

- [x] **H4 — Thiếu hoàn toàn UI cho Whitelist và nút Loại SV kèm lý do (Plan 4 & 5):**
  - *Vị trí:* `plan-4-activities-map-lifecycle.md:74-85`, `ket-qua-ki-vong-plan-4.md:13-20`, `plan-5-registrations-whitelist-waitlist.md:82-94`, `ket-qua-ki-vong-plan-5.md:12-15`, `2026-12-27-ctxh-system-design.md:195`
  - *Vấn đề:* Đã có API Whitelist và API loại SV kèm lý do, nhưng chưa có phần mô tả UI ở cả Plan 4 lẫn Plan 5; Mục 6.2 của `System Design` cũng chưa liệt kê `GET/PUT /activities/{id}/whitelists` và `DELETE /activities/{id}/registrations/{regId}`.
  - *Cách sửa:* Bổ sung UI cấu hình Whitelist và UI loại SV kèm lý do vào Plan 4/5 + file kỳ vọng; cập nhật danh sách endpoint ở Mục 6.2 `System Design`.

- [x] **H5 — Thiếu mô tả Request fields cho `POST /api/v1/files/upload` khi chuyển sang Plan 1:**
  - *Vị trí:* `Ke_hoach/plans/plan-1/docs-api-plan-1.md:111-117`, `Ke_hoach/plans/plan-0/docs-api-plan-0.md:1`
  - *Vấn đề:* Bị mất đặc tả `multipart/form-data` (`file`, `folder`: `avatars|covers|evidences`, `activityId`) khi chuyển sang Plan 1; tiêu đề `docs-api-plan-0.md` vẫn còn `& File Storage`.
  - *Cách sửa:* Bổ sung đầy đủ các form field vào §7.1 của `docs-api-plan-1.md` và cập nhật tiêu đề `docs-api-plan-0.md`.

---

### B. Mức MEDIUM (Sót chữ cũ, vênh hợp đồng API & thiếu testcase biên)

- [x] **M1 — Sót chữ cũ mâu thuẫn với quyết định mới:**
  - `Docs/cot-loi.md:167`: Xóa cụm **`đợt kiểm tra GPS`** ở Mục 5 (Đồng bộ Real-time).
  - `Docs/cot-loi.md:27`: Đổi *"xem/duyệt danh sách đăng ký"* → *"xem/quản lý danh sách đăng ký (loại SV kèm lý do)"*.
  - `Ke_hoach/plans/plan-1/plan-1-auth-home-admin-shell.md:8`: Đổi *"đọc Dynamic RBAC claims"* → *"đọc quyền & trạng thái từ `IMemoryCache`"*.
  - `Ke_hoach/plans/plan-1/ket-qua-ki-vong-plan-1.md:26`: Đổi *"`permissions` trong JWT"* → *"`permissions` từ `auth-context` / phiên đăng nhập"*.
  - `Ke_hoach/2026-12-27-ctxh-system-design.md:216`: Đổi chữ `APPROVED` → `UPCOMING / REGISTRATION_OPEN`.

- [x] **M2 — Vênh hợp đồng API ở Plan 3:**
  - `Ke_hoach/plans/plan-3/docs-api-plan-3.md:58`: Bổ sung query param `roleId=` cho `GET /api/v1/users` (khớp yêu cầu lọc theo Vai trò ở `ket-qua-ki-vong-plan-3.md:6`).
  - `Ke_hoach/plans/plan-3/ket-qua-ki-vong-plan-3.md:10`: Tách rõ việc sửa **Vai trò** gọi `PUT /api/v1/users/{userId}/roles` (Plan 2), không gộp vào `PUT /api/v1/users/{id}`.
  - `Ke_hoach/plans/plan-3/docs-api-plan-3.md:77`: Bổ sung gọi `IMandatoryAssignmentService` cho các SV import thành công ở `POST /api/v1/users/import`.
  - `Ke_hoach/plans/plan-3/docs-api-plan-3.md:50`: Bổ sung `page`, `pageSize`, `totalPages` vào object `history` của `GET /api/v1/users/me/social-work-summary` cho khớp chuẩn `PagedResult<T>`.

- [x] **M3 — Chưa dọn `.env.example`:**
  - *Vị trí:* `.env.example:19-48`
  - *Cách sửa:* Bỏ phần SQL Server, Redis, NextAuth không dùng; bổ sung biến Supabase Storage, SMTP và `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (có thể làm ngay hoặc thực hiện trong Task 1 Plan 0).

- [x] **M4 — Thiếu một số testcase biên nhỏ:**
  - `Ke_hoach/plans/plan-1/testcase-plan-1.md`: Bổ sung TC kiểm chứng phạm vi Khoa `403` (`STAFF` Khoa A thao tác tài nguyên Khoa B).
  - `Ke_hoach/plans/plan-3/testcase-plan-3.md`: Bổ sung TC cho `GET /api/v1/users/import-template` và kiểm chứng gọi `IMandatoryAssignmentService` khi tạo/import SV.

---

### C. Mức LOW (Chi tiết nhỏ)

- [x] **L1 — `docs-api-plan-2.md:19`:** Bổ sung `| 409 Conflict` cho `PUT /api/v1/roles/{id}` khi sửa `code`/`scopeType` role hệ thống (khớp `testcase-plan-2.md`).
- [x] **L2 — Plan 7 (`plan-7:67` & `docs-api-plan-7.md:20`):** Thêm `&completionStatus=` vào dòng `Produces` của `GET /reports/social-work/export` và ghi chú phạm vi `EXTERNAL` Organizer cho `GET /reports/dashboard`.
