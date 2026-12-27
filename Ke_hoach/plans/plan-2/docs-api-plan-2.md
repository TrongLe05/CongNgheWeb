# Tài Liệu API — Plan 2 (Dynamic RBAC & Catalogs)

> **Auth:** Bearer JWT + Permission tương ứng (`roles.manage`, `catalogs.manage`).

---

## 1. Quản Lý Vai Trò & Phân Quyền (Dynamic RBAC)

### 1.1. Danh sách & Chi tiết Vai trò / Quyền
- `GET /api/v1/roles?search=&sortBy=&sortOrder=&page=1&pageSize=20` → `200 OK`: Danh sách vai trò có phân trang kèm số lượng quyền.
- `GET /api/v1/roles/{id}` → `200 OK`: Chi tiết vai trò kèm mảng `permissionIds[]` đang được gán.
- `GET /api/v1/permissions` → `200 OK`: Toàn bộ danh sách quyền nhóm theo `module`.

### 1.2. Tạo / Sửa / Xóa Vai trò
- `POST /api/v1/roles`
```json
{ "code": "CLUB_LEADER", "name": "Chủ nhiệm CLB", "scopeType": "FACULTY" }
```
  - `201 Created` | `409 Conflict` (trùng `code`) | `403 Forbidden`.
- `PUT /api/v1/roles/{id}` → `200 OK` | `404 Not Found` | `409 Conflict` (cố sửa `code`/`scopeType` của vai trò hệ thống `is_system = true`).
- `DELETE /api/v1/roles/{id}` → `204 No Content` | `409 Conflict` (vai trò hệ thống `is_system = true` hoặc đang có user sử dụng).

### 1.3. Cập Nhật Ma Trận Quyền Cho Vai Trò
- `PUT /api/v1/roles/{id}/permissions`
```json
{ "permissionIds": ["uuid-1", "uuid-2"] }
```
  - `200 OK` | `409 Conflict` (cố gỡ `roles.manage` khỏi `ADMIN`).

### 1.4. Gán Đa Vai Trò & Phạm Vi Khoa Cho Người Dùng *(đặt trong `RolesController.cs`)*
- `PUT /api/v1/users/{userId}/roles`
```json
{
  "assignments": [
    { "roleId": "uuid-staff", "facultyId": "uuid-faculty-cntt" },
    { "roleId": "uuid-organizer", "facultyId": "uuid-faculty-kt" }
  ]
}
```
  - `200 OK` (gọi `IPermissionCacheInvalidator`) | `400 Bad Request` (vai trò `FACULTY` thiếu `facultyId`) | `404 Not Found` | `409 Conflict` (gỡ `ADMIN` khỏi Admin cuối cùng).

---

## 2. Quản Lý Danh Mục (Catalogs)

> **Phân quyền:** `GET` mở cho mọi người dùng đã đăng nhập; `POST`/`PUT`/`DELETE` yêu cầu quyền `catalogs.manage`. Tất cả `GET` hỗ trợ `page`, `pageSize`, `search`, `sortBy`, `sortOrder` (riêng `/classes` hỗ trợ thêm `facultyId`, `cohortId`).

| Tài nguyên | Endpoint | Request Body mẫu (`POST`/`PUT`) | Mã lỗi thường gặp |
| :--- | :--- | :--- | :--- |
| **Khoa** | `/api/v1/faculties` | `{ "code": "Cnkt", "name": "Công nghệ Kỹ thuật", "isActive": true }` | `409` trùng mã / đang có lớp |
| **Khóa học** | `/api/v1/cohorts` | `{ "code": "K23", "name": "Khóa 2023", "admissionYear": 2023 }` | `409` trùng mã / đang có lớp |
| **Lớp** | `/api/v1/classes` | `{ "code": "DHCNTT23A", "name": "ĐH CNTT 23A", "facultyId": "...", "cohortId": "..." }` | `404` sai Khoa/Khóa, `409` trùng mã |
| **Học kỳ** | `/api/v1/semesters` | `{ "name": "HK1 2026-2027", "academicYear": "2026-2027", "startDate": "2026-09-01", "endDate": "2027-01-15", "isCurrent": true }` | `400` ngày kết thúc <= ngày bắt đầu |
| **Loại hoạt động** | `/api/v1/activity-categories` | `{ "name": "Tình nguyện cộng đồng", "description": "..." }` | `409` trùng tên / đang có hoạt động |
