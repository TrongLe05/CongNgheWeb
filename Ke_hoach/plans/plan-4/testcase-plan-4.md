# Testcase — Plan 4 (Hoạt Động, Google Maps `MapPicker` & Tự Động Lưu Trữ)

| Mã TC | Chức năng | Kịch bản / Dữ liệu đầu vào | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- |
| **TC4-01** | Cán bộ tạo hoạt động | `STAFF` Khoa CNTT tạo hoạt động mới với dữ liệu hợp lệ | Trả `201 Created`, trạng thái `PENDING` (chưa công khai cho SV). |
| **TC4-02** | BTC / Admin tạo hoạt động | `ORGANIZER` (Khoa, Trường hoặc External) hoặc `ADMIN` tạo hoạt động | Trả `201 Created`, tự động công bố (`UPCOMING` / `REGISTRATION_OPEN`), không cần qua bước duyệt. |
| **TC4-03** | Duyệt hoạt động theo phạm vi Khoa | `ORGANIZER` Khoa CNTT duyệt hoạt động `PENDING` của `STAFF` Khoa CNTT vs `STAFF` Khoa Kinh tế | Cùng Khoa → `200 OK` (công bố); khác Khoa → `403 Forbidden`. |
| **TC4-04** | Từ chối & Gửi duyệt lại | Admin/BTC từ chối hoạt động (`REJECTED`, kèm lý do); Cán bộ sửa và bấm gửi duyệt lại | Chuyển `REJECTED` → sửa hợp lệ → gọi `POST /{id}/submit` quay lại `PENDING`. |
| **TC4-05** | Validation thời gian, tọa độ & slot | `registrationOpenAt >= registrationCloseAt`, `endTime <= startTime`, `lat > 90` / `lng > 180`, `geofenceRadiusMeters <= 0`, `socialWorkDays <= 0`, hoặc sửa `maxParticipants < currentRegisteredCount` | Trả `400 Bad Request` (lỗi input) hoặc `409 Conflict` (giảm slot nhỏ hơn số đã đăng ký). |
| **TC4-06** | Khóa sửa khi đang diễn ra & Hủy hoạt động | Sửa giờ/ngày CTXH khi `IN_PROGRESS`/`ENDED`; gọi `POST /{id}/cancel` khi đã có 30 SV đăng ký | Sửa khi đang diễn ra/kết thúc trả `409 Conflict`; `cancel` chuyển trạng thái `CANCELLED`, hủy toàn bộ 30 đăng ký và đẩy thông báo SignalR. |
| **TC4-07** | Chặn xóa hoạt động đã kết thúc | Admin gọi `DELETE /api/v1/activities/{endedId}` | Trả `409 Conflict` (*"Không được phép xóa hoạt động đã kết thúc"*); bản ghi vẫn nguyên vẹn trong DB. |
| **TC4-08** | Cách ly BTC bên ngoài | `EXTERNAL` Organizer A gọi `PUT /api/v1/activities/{id}` của External Organizer B | Trả `403 Forbidden`. |
| **TC4-09** | Tự động chuyển trạng thái & lưu trữ | `ActivityLifecycleWorker` chạy khi hoạt động đã `ENDED` quá 30 ngày | Tự động đặt `is_archived = true`, `archived_at = NOW()`; ẩn khỏi `GET /api/v1/activities` và xuất hiện trong `GET /api/v1/activities/archived`. |
| **TC4-10** | Google Maps `MapPicker` | Mở form tạo hoạt động: kiểm tra ẩn POI, chọn vị trí + kéo bán kính 100m; thử trường hợp thiếu API key | Bản đồ không hiện quán ăn/nhà hàng, cập nhật đúng `lat/lng/radius`; khi thiếu key hiện fallback nhập tay không crash trang. |
