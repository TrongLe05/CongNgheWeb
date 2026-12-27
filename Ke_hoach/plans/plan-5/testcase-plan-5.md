# Testcase — Plan 5 (Đăng Ký, Hoạt Động Bắt Buộc, Whitelist & Waitlist)

| Mã TC | Chức năng | Kịch bản / Dữ liệu đầu vào | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- |
| **TC5-01** | Đăng ký hợp lệ | SV thuộc đúng `target_scope` bấm đăng ký trong thời gian mở khi còn slot | Trả `201 Created`, `status = REGISTERED`, bắn SignalR `ActivitySlotsUpdated`. |
| **TC5-02** | Chống vượt slot (Concurrency) | 20 request đồng thời bấm đăng ký khi hoạt động chỉ còn **1 slot cuối** (`99/100`) | Đúng **1** request nhận `REGISTERED`, **19** request còn lại vào `WAITLISTED`; tổng `REGISTERED` không bao giờ > 100. |
| **TC5-03** | Chặn trùng khung giờ | SV đã đăng ký Hoạt động A (`07:00–11:00`), bấm đăng ký Hoạt động B (`09:00–12:00` cùng ngày) | Trả `409 Conflict` (*"Bạn đã đăng ký một hoạt động khác trùng khung giờ này"*). |
| **TC5-04** | Whitelist mở đăng ký sớm | Đang ở khung `early_access_start_at` dành cho Khóa 23; SV Khóa 24 bấm đăng ký vs SV Khóa 23 | SV Khóa 24 nhận `403 Forbidden`; SV Khóa 23 đăng ký thành công (`201 Created`). |
| **TC5-05** | Suất riêng (`is_separate_quota`) | Hoạt động đã đầy `100/100`; Cán bộ Đoàn thuộc suất riêng (`separate_quota_limit = 10`) bấm đăng ký | Đăng ký thành công (`registrationType = WHITELIST_SEPARATE`), không làm tăng slot chung; người thứ 11 bị chặn. |
| **TC5-06** | Hủy tự do, Đôn Waitlist FIFO & Tái đăng ký | Trong thời gian còn mở: SV A hủy (dùng `FOR UPDATE`); người đầu Waitlist B bị trùng giờ → tự động bỏ qua B và đôn C; sau đó SV A đăng ký lại | A chuyển `CANCELLED`, C được đôn `REGISTERED` + thông báo; A đăng ký lại tái kích hoạt bản ghi cũ không lỗi `UNIQUE`. |
| **TC5-07** | Hủy sau khi đóng & BTC loại SV | (1) Sau `registration_close_at`: SV tự hủy → `409`; gửi `cancel-request` → duyệt không đôn Waitlist. (2) BTC gọi `DELETE /registrations/{regId}` kèm lý do | Loại SV thành công, gửi thông báo SignalR cho SV và ghi `audit_logs`. |
| **TC5-08** | Tự động gán Hoạt động Bắt buộc | Công bố Hoạt động Bắt buộc cho Khoa CNTT khi SV X đang đăng ký 1 hoạt động không bắt buộc trùng giờ | Toàn bộ SV Khoa CNTT tự động được gán `MANDATORY`/`REGISTERED`; hoạt động không bắt buộc trùng giờ của SV X tự động hủy kèm thông báo. |
| **TC5-09** | Xin phép vắng Hoạt động Bắt buộc | SV gửi đơn xin phép kèm lý do + minh chứng tại `end_time + 12h` vs `end_time + 25h` | Tại `+12h`: nhận `200 OK` (`CANCEL_PENDING` → BTC duyệt thành `EXCUSED`, không bị đánh đỏ). Tại `+25h`: trả `400 Bad Request` (quá hạn 24h). |
| **TC5-10** | Xuất danh sách Excel | BTC/Admin gọi `GET /api/v1/activities/{id}/registrations/export` | Trả file `.xlsx` hợp lệ đầy đủ cột MSSV, Họ tên, Lớp, Khoa, Trạng thái, Loại đăng ký. |
