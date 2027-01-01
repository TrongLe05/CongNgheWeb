# Tài Liệu API — Plan 3 (Users, Import & Student Profile)

> **Base URL:** `/api/v1/users` | **Auth:** Bearer JWT.

---

## 1. Hồ Sơ Cá Nhân (Mọi Người Dùng Đã Đăng Nhập)

### 1.1. Lấy Thông Tin Cá Nhân
- `GET /api/v1/users/me` → `200 OK` trả thông tin đầy đủ (MSSV, Họ tên, Email, Khoa, Lớp, Khóa, Avatar, SĐT, Địa chỉ, Vai trò, Quyền).

### 1.2. Sinh Viên Tự Cập Nhật Hồ Sơ
- `PATCH /api/v1/users/me`
```json
{
  "avatarUrl": "avatars/9f1c2b3a-.../avt.png",
  "phone": "0912345678",
  "address": "Cao Lãnh, Đồng Tháp"
}
```
- **Thành công (`200 OK`)** | **Lỗi (`400 Bad Request`)**: Sai định dạng SĐT hoặc `avatarUrl` không bắt đầu bằng `avatars/{currentUserId}/` (chặn `..`, `evidences/`, URL ngoài). *(Mọi trường định danh như `studentCode`, `facultyId` bị bỏ qua.)*

### 1.3. Tiến Độ & Lịch Sử CTXH (Kiểu Lịch Sử Trận Đấu)
- `GET /api/v1/users/me/social-work-summary?page=1&pageSize=20`
- **Thành công (`200 OK`):**
```json
{
  "totalDays": 4.5,
  "targetDays": 8.0,
  "isCompleted": false,
  "history": {
    "items": [
      {
        "activityId": "uuid-act-1",
        "title": "Hiến máu nhân đạo 2026",
        "startTime": "2026-10-10T07:00:00Z",
        "registrationStatus": "COMPLETED",
        "daysAwarded": 0.5,
        "visualState": "WIN_GREEN",
        "hasDisciplineWarning": false
      },
      {
        "activityId": "uuid-act-2",
        "title": "Sinh hoạt công dân đầu khóa",
        "startTime": "2026-09-05T07:00:00Z",
        "registrationStatus": "ABSENT",
        "daysAwarded": 0.0,
        "visualState": "LOSS_RED",
        "hasDisciplineWarning": true
      }
    ],
    "page": 1,
    "pageSize": 20,
    "totalCount": 2,
    "totalPages": 1
  }
}
```

---

## 2. Quản Lý Tài Khoản (Admin — Quyền `users.manage` & `users.import`)

- `GET /api/v1/users?search=&facultyId=&classId=&roleId=&isLocked=&sortBy=&sortOrder=&page=1&pageSize=20` → `200 OK` danh sách phân trang (không bao gồm `is_deleted = true`).
- `GET /api/v1/users/{id}` → `200 OK` chi tiết đầy đủ 1 tài khoản (phục vụ mở form Sửa) | `404 Not Found`.
- `GET /api/v1/users/import-template` *(quyền `users.import`)* → `200 OK` tải file `.xlsx` mẫu gồm đúng 5 cột: `StudentCode`, `FullName`, `Email`, `Phone`, `Address`.
- `POST /api/v1/users` *(quyền `users.manage` — Tạo lẻ)*:
```json
{
  "studentCode": "0023412345",
  "email": "sv@dthu.edu.vn",
  "fullName": "Nguyễn Văn A",
  "facultyId": "uuid-faculty",
  "classId": "uuid-class",
  "cohortId": "uuid-cohort",
  "passwordMode": "MSSV_AT_FACULTY",
  "roleAssignments": [
    { "roleId": "uuid-student", "facultyId": null }
  ]
}
```
  - `201 Created` (tự động gọi `IMandatoryAssignmentService` nếu là SV) | `409 Conflict` (trùng Email hoặc MSSV).
- `POST /api/v1/users/import` *(quyền `users.import`, `multipart/form-data`: `file` Excel/CSV theo template, `classId`, `passwordMode`: `MSSV_AT_FACULTY` | `RANDOM_STRONG`)*:
  - `200 OK`: `{ "importedCount": 48, "failedCount": 2, "errors": [{ "rowNumber": 4, "reason": "Trùng MSSV" }], "generatedCredentials": [...] }` (tự động gọi `IMandatoryAssignmentService` cho từng sinh viên import thành công).
  - `400 Bad Request`: Sai định dạng file hoặc thiếu cột bắt buộc (`StudentCode`, `FullName`, `Email`).
- `PUT /api/v1/users/{id}` (Admin sửa đầy đủ tất cả trường) → `200 OK` | `404 Not Found` | `409 Conflict`.
- `PATCH /api/v1/users/{id}/lock` (`{ "isLocked": true }`) → `200 OK` (thu hồi Refresh Token + xóa `IMemoryCache`) | `409 Conflict` (tự khóa mình / khóa Admin cuối cùng).
- `POST /api/v1/users/{id}/reset-password` (`{ "passwordMode": "RANDOM_STRONG" }`) → `200 OK` (đặt lại `must_change_password = true`, thu hồi refresh token + xóa cache).
- `DELETE /api/v1/users/{id}` (Xóa mềm) → `204 No Content` (thu hồi refresh token + xóa cache) | `409 Conflict` (tự xóa mình / xóa Admin cuối cùng).
