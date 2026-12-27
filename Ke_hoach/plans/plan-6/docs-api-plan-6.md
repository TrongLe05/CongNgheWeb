# Tài Liệu API — Plan 6 (Attendance, Appeals, Notifications & SignalR)

> **Auth:** Bearer JWT | **SignalR Hub:** `/hubs/ctxh?access_token={jwt}`

---

## 1. Phiên Điểm Danh & Check-in GPS

### 1.1. Danh Sách, Mở & Đóng Phiên Điểm Danh (Cán Bộ / BTC / Admin)
- `GET /api/v1/activities/{activityId}/attendance-sessions` → `200 OK` danh sách các phiên điểm danh của hoạt động.
- `POST /api/v1/activities/{activityId}/attendance-sessions`
```json
{ "sessionType": "MAIN_ATTENDANCE", "durationMinutes": 20 }
```
  - `201 Created`: Trả `sessionId`, `qrToken` (nếu là `QR`), `expiresAt`; đồng thời đẩy SignalR `AttendanceSessionOpened`.
  - `403 Forbidden`: Ngoài phạm vi Khoa / External khác.
- `POST /api/v1/attendance-sessions/{sessionId}/close`
  - `200 OK`: Đóng phiên (`closed_at = NOW()`), **chạy lại `GpsClusterAnalyzer.AnalyzeCluster` trên toàn bộ bản ghi của phiên** (bắt mọi ca check-in sớm lúc `< 5` mẫu bị lệch cụm `> 100m` → chuyển `ANOMALY_PENDING`), trả tổng số `validCount`/`anomalyCount`, và đẩy SignalR `AttendanceSessionClosed`.

### 1.2. Sinh Viên Bấm Nút Điểm Danh (GPS / QR)
- `POST /api/v1/attendance-sessions/{sessionId}/check-in`
```json
{
  "method": "GPS_BUTTON",
  "latitude": 10.456812,
  "longitude": 105.634590,
  "qrToken": null
}
```
- **Thành công (`200 OK`):**
```json
{
  "recordId": "uuid-rec",
  "status": "VALID",
  "distanceToVenueMeters": 18.4,
  "distanceToClusterMeters": 12.1,
  "anomalyReason": null
}
```
*(Nếu lệch bán kính hoặc cụm `> 100m`, trả `status: "ANOMALY_PENDING"` kèm `anomalyReason`.)*
- **Lỗi (`ProblemDetails`):** `400 Bad Request` (phiên đã đóng, sai `qrToken`, thiếu tọa độ), `403 Forbidden` (SV không đăng ký hoạt động), `409 Conflict` (đã điểm danh trong phiên này).

### 1.3. Điểm Danh Thủ Công & Duyệt Phiên Tự Động (`AUTO_FALLBACK`)
- `POST /api/v1/activities/{activityId}/attendance-records/manual` (`{ "userIds": ["uuid-1", "uuid-2"] }`) → `200 OK` (ghi `audit_logs`).
- `POST /api/v1/attendance-sessions/{sessionId}/approve-auto` (`{ "approvedUserIds": [...] }`) → `200 OK` (chốt duyệt, cộng ngày CTXH và ghi `audit_logs`).

### 1.4. Xem Danh Sách Bản Ghi & Xử Lý Ca Bất Thường
- `GET /api/v1/activities/{activityId}/attendance-records?status=&search=&sortBy=&sortOrder=&page=1&pageSize=20` → `200 OK` danh sách bản ghi điểm danh phân trang.
- `GET /api/v1/activities/{activityId}/attendance-records/anomalies?search=&sortBy=&sortOrder=&page=1&pageSize=20` → `200 OK` danh sách `ANOMALY_PENDING` kèm khoảng cách tới địa điểm & tâm cụm.
- `PATCH /api/v1/attendance-records/{recordId}/review` (`{ "approved": true, "note": "Đã xác nhận có mặt" }`) → `200 OK` (lưu `reviewer_note`, `reviewed_at`, ghi `audit_logs`).

---

## 2. Khiếu Nại Điểm Danh (Appeals)
- `GET /api/v1/activities/{activityId}/appeals?status=&search=&sortBy=&sortOrder=&page=1&pageSize=20` → `200 OK` danh sách khiếu nại cho `/admin/attendance`.
- `POST /api/v1/activities/{activityId}/appeals`
```json
{
  "attendanceRecordId": null,
  "reason": "Có tham gia đầy đủ nhưng điện thoại hết pin quên bấm điểm danh",
  "evidenceUrls": ["evidences/uuid-act/uuid-user/anh-chup-tai-su-kien.jpg"]
}
```
  - `201 Created` | `400 Bad Request` (thiếu lý do hoặc thiếu minh chứng).
- `PATCH /api/v1/appeals/{appealId}/review` (`{ "approved": true, "reviewerNote": "Hợp lệ" }`) → `200 OK` (nếu `true` tự động thu hồi `ABSENT_WARNING` nếu có, cộng `APPEAL_APPROVED` vào `social_work_ledger`, và ghi `audit_logs`).

---

## 3. Thông Báo Trong Ứng Dụng (Notifications)
- `GET /api/v1/notifications?isRead=&page=1&pageSize=20` → `200 OK` kèm `unreadCount`.
- `PATCH /api/v1/notifications/{id}/read` → `204 No Content`.
- `PATCH /api/v1/notifications/read-all` → `204 No Content`.

---

## 4. Sự Kiện SignalR Hub (`/hubs/ctxh`)
- **Client gọi:** `JoinActivityGroup(activityId)`, `LeaveActivityGroup(activityId)`.
- **Server đẩy:** `ActivitySlotsUpdated`, `AttendanceSessionOpened`, `AttendanceSessionClosed`, `NotificationReceived`, `ActivityStatusChanged`.
