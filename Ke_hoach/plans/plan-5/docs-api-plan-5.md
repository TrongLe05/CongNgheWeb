# Tài Liệu API — Plan 5 (Registrations, Whitelist & Waitlist)

> **Base URL:** `/api/v1/activities/{activityId}/registrations` | **Auth:** Bearer JWT.

---

## 1. Sinh Viên Đăng Ký Tham Gia
- **Endpoint:** `POST /api/v1/activities/{activityId}/registrations`
- **Request Body:** *(rỗng)*
- **Thành công (`201 Created`):**
```json
{
  "registrationId": "uuid-reg",
  "activityId": "uuid-act",
  "registrationType": "NORMAL",
  "status": "REGISTERED",
  "waitlistPosition": null,
  "registeredAt": "2026-11-02T08:15:00Z"
}
```
*(Nếu hết slot, trả `status: "WAITLISTED"` kèm `waitlistPosition`.)*
- **Các trường hợp lỗi (`ProblemDetails`):**
  - `400 Bad Request`: Chưa tới giờ mở đăng ký hoặc đã quá giờ đóng đăng ký.
  - `403 Forbidden`: Không thuộc `target_scope`, hoặc đang trong khung mở sớm Whitelist nhưng SV không thuộc Whitelist.
  - `409 Conflict`: Đã đăng ký trước đó, trùng khung giờ với hoạt động khác, hoặc vượt `separate_quota_limit`.

---

## 2. Sinh Viên Hủy Đăng Ký Tự Do (Khi Còn Mở Đăng Ký)
- **Endpoint:** `DELETE /api/v1/activities/{activityId}/registrations/me`
- **Thành công (`204 No Content`):** Chuyển `CANCELLED`, tự động đôn người đầu tiên trong `WAITLISTED` (FIFO) lên `REGISTERED`.
- **Lỗi (`409 Conflict`):** Đã quá `registration_close_at` hoặc là hoạt động `MANDATORY` (bắt buộc phải gửi đơn xin duyệt).

---

## 3. Gửi Đơn Xin Hủy Sau Hạn / Xin Phép Vắng Hoạt Động Bắt Buộc
- **Endpoint:** `POST /api/v1/activities/{activityId}/registrations/me/cancel-request`
- **Request Body:**
```json
{
  "reason": "Bị sốt cao, có giấy khám bệnh",
  "evidenceUrls": ["evidences/uuid-act/uuid-user/giay-kham.jpg"]
}
```
- **Thành công (`200 OK`):** Chuyển `status = CANCEL_PENDING` (lưu trạng thái trước đó để khôi phục nếu bị từ chối; đối với hoạt động bắt buộc trong hạn `end_time + 24h`, cho phép gửi kể cả khi đã bị đánh `ABSENT`).
- **Lỗi (`400 Bad Request`):** Thiếu lý do, hoặc nộp sau `end_time + 24h` (đối với hoạt động bắt buộc).

---

## 4. Duyệt Đơn Xin Hủy / Xin Phép (Cán Bộ / BTC / Admin)
- **Endpoint:** `PATCH /api/v1/activities/{activityId}/registrations/{regId}/cancel-review`
- **Request Body:** `{ "approved": true, "reviewerNote": "Đã xác nhận giấy khám bệnh" }`
- **Thành công (`200 OK`):**
  - Nếu `approved = true`: chuyển `EXCUSED` (với hoạt động bắt buộc — đồng thời tự động đặt **`is_revoked = true` cho `ABSENT_WARNING`** trong `social_work_ledger` nếu có) hoặc `CANCELLED` (với không bắt buộc, không tự đôn Waitlist sau hạn đóng).
  - Nếu `approved = false`: khôi phục trạng thái trước khi gửi đơn (`REGISTERED` hoặc `ABSENT`).
- **Lỗi:** `403 Forbidden` (ngoài phạm vi Khoa), `404 Not Found`.

---

## 5. BTC Loại Sinh Viên Khỏi Danh Sách Kèm Lý Do & Quản Lý Whitelist
- `DELETE /api/v1/activities/{activityId}/registrations/{regId}` *(quyền `registrations.manage` trong phạm vi Khoa/Trường)*:
  - Request Body: `{ "reason": "Không đủ điều kiện sức khỏe theo yêu cầu sự kiện" }`
  - `204 No Content` (chuyển `CANCELLED`, gửi thông báo SignalR cho SV, ghi `audit_logs`, đôn Waitlist FIFO nếu còn trong hạn mở đăng ký) | `400 Bad Request` (thiếu lý do) | `403 Forbidden`.
- `GET /api/v1/activities/{activityId}/whitelists` → `200 OK` danh sách quy tắc Whitelist.
- `PUT /api/v1/activities/{activityId}/whitelists` → `200 OK` cập nhật danh sách quy tắc Whitelist (`ruleType`, `targetValue`, `earlyAccessStartAt`, `isSeparateQuota`, `separateQuotaLimit`).

---

## 6. Xem Danh Sách & Xuất Excel (Cán Bộ / BTC / Admin)
- `GET /api/v1/activities/{activityId}/registrations?status=&search=&sortBy=&sortOrder=&page=1&pageSize=20` → `200 OK` danh sách phân trang.
- `GET /api/v1/activities/{activityId}/registrations/export` → `200 OK` (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, file `.xlsx`).
