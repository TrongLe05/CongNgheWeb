# Tài Liệu API — Plan 4 (Activities & Archive)

> **Base URL:** `/api/v1/activities` | **Auth:** Bearer JWT (xem danh sách/chi tiết công khai cho SV đã đăng nhập; tạo/sửa/duyệt kiểm tra Dynamic RBAC + phạm vi Khoa).

---

## 1. Danh Sách & Kho Lưu Trữ
- `GET /api/v1/activities?search=&status=&facultyId=&semesterId=&isMandatory=&sortBy=&sortOrder=&page=1&pageSize=12`
  - `200 OK`: Danh sách hoạt động chưa lưu trữ (`is_archived = false`) có phân trang.
- `GET /api/v1/activities/archived?search=&semesterId=&sortBy=&sortOrder=&page=1&pageSize=12`
  - `200 OK`: Danh sách hoạt động đã kết thúc và được tự động lưu trữ (`is_archived = true`).
- `GET /api/v1/activities/{id:guid}`
  - `200 OK`: Chi tiết hoạt động kèm tọa độ, bán kính, đối tượng áp dụng, cấu hình `whitelists[]`.
  - `404 Not Found`: Không tồn tại.

---

## 2. Tạo & Chỉnh Sửa Hoạt Động
- `POST /api/v1/activities`
```json
{
  "title": "Ngày Chủ nhật xanh - Dọn vệ sinh khuôn viên",
  "description": "Chi tiết hoạt động...",
  "coverImageUrl": "covers/uuid/banner.jpg",
  "facultyId": "uuid-faculty-cntt",
  "organizerUnitName": "Đoàn Khoa CNTT",
  "semesterId": "uuid-semester",
  "categoryId": "uuid-category",
  "locationName": "Sân chính Khu A",
  "latitude": 10.456789,
  "longitude": 105.634567,
  "geofenceRadiusMeters": 100,
  "startTime": "2026-11-15T07:00:00Z",
  "endTime": "2026-11-15T11:00:00Z",
  "registrationOpenAt": "2026-11-01T00:00:00Z",
  "registrationCloseAt": "2026-11-14T17:00:00Z",
  "maxParticipants": 100,
  "socialWorkDays": 0.5,
  "isMandatory": false,
  "isDraft": false,
  "targetScope": { "type": "FACULTY", "facultyIds": ["uuid-faculty-cntt"] },
  "whitelists": [
    { "ruleType": "COHORT", "targetValue": "K23", "earlyAccessStartAt": "2026-10-30T00:00:00Z", "isSeparateQuota": false, "separateQuotaLimit": null }
  ]
}
```
  - `201 Created`: Trả đối tượng hoạt động (`DRAFT` nếu `isDraft = true`; `PENDING` nếu Cán bộ tạo; `UPCOMING`/`REGISTRATION_OPEN` nếu BTC/Admin tạo — tự động gọi `IMandatoryAssignmentService` nếu `isMandatory = true`).
  - `400 Bad Request`: Sai thời gian (`open >= close`, `close > start`, `start >= end`), `lat/lng` ngoài phạm vi `[-90..90] / [-180..180]`, bán kính `<= 0`, ngày CTXH `<= 0`.
  - `403 Forbidden`: Không có quyền hoặc tạo ngoài Khoa được phân công.

- `PUT /api/v1/activities/{id:guid}`
  - `200 OK` | `403 Forbidden` (ngoài phạm vi Khoa/External khác) | `409 Conflict` (sửa giờ/ngày CTXH khi đã `IN_PROGRESS`/`ENDED`, hoặc giảm `maxParticipants < currentRegisteredCount`).

- `DELETE /api/v1/activities/{id:guid}`
  - `204 No Content` (chỉ áp dụng cho `DRAFT` / `PENDING` / `REJECTED`).
  - `409 Conflict`: **Chặn xóa hoàn toàn** nếu hoạt động đã `ENDED`.

---

## 3. Quy Trình Duyệt & Hủy Hoạt Động
- `POST /api/v1/activities/{id:guid}/submit` — Cán bộ gửi duyệt từ `DRAFT`/`REJECTED` → `200 OK` (`PENDING`).
- `POST /api/v1/activities/{id:guid}/approve` — BTC (cùng Khoa/cấp Trường) hoặc Admin duyệt → `200 OK` (công bố hoạt động + gọi `IMandatoryAssignmentService` nếu `isMandatory = true`).
- `POST /api/v1/activities/{id:guid}/reject` (`{ "reason": "Thiếu kế hoạch an toàn" }`) → `200 OK` (`REJECTED`, lưu `rejection_reason`).
- `POST /api/v1/activities/{id:guid}/cancel` (`{ "reason": "Thời tiết xấu" }`) → `200 OK` (`CANCELLED`, lưu `cancellation_reason`, tự động hủy toàn bộ `activity_registrations` & thông báo cho SV đã đăng ký).
  - Lỗi chung: `403 Forbidden` (không đúng phạm vi duyệt), `409 Conflict` (sai trạng thái chuyển đổi).
