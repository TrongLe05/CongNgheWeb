# Testcase — Plan 7 (Dashboard, Báo Cáo Excel/PDF & Audit Log)

| Mã TC | Chức năng | Kịch bản / Dữ liệu đầu vào | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- |
| **TC7-01** | Dashboard toàn trường (Admin) | Admin gọi `GET /api/v1/reports/dashboard?semesterId=...` | Trả `200 OK` gồm tổng SV, tổng hoạt động theo tháng, tỷ lệ tham gia, số SV đạt `>= 8.0` ngày và chưa đạt `< 8.0` ngày. |
| **TC7-02** | Giới hạn phạm vi Khoa & External | Cán bộ Khoa CNTT gọi `dashboard?facultyId=<KhoaKinhTe>`; `EXTERNAL` Organizer gọi `dashboard` | Cán bộ Khoa CNTT nhận `403 Forbidden`; `EXTERNAL` Organizer chỉ thấy số liệu các hoạt động do chính mình tạo (`created_by`). |
| **TC7-03** | Lọc `STUDENT`, `is_deleted` & Tách `semesterDays` vs `cumulativeTotalDays` | Lớp có 40 SV (`5 SV 0.0 ngày`, `1 SV đã xóa mềm`) + 2 tài khoản `ADMIN`/`STAFF`; lọc theo `HK1` | Trả đúng **39 SV** đang hoạt động (bỏ SV xóa mềm & bỏ Admin/Staff); mỗi SV có cả `semesterDays` (trong HK1) và `cumulativeTotalDays` (`isCompleted = cumulativeTotalDays >= 8.0`). |
| **TC7-04** | Xuất báo cáo Excel (`.xlsx`) | Gọi `GET /api/v1/reports/social-work/export?format=xlsx&classId=...` | Trả `200 OK`, đúng header `Content-Type` Excel và `Content-Disposition`, mở file hiển thị đúng tiếng Việt có dấu. |
| **TC7-05** | Xuất báo cáo PDF (`.pdf`) | Gọi `GET /api/v1/reports/social-work/export?format=pdf&facultyId=...` | Trả `200 OK` (`application/pdf`), hiển thị đúng font tiếng Việt có dấu, bảng tổng hợp rõ ràng. |
| **TC7-06** | Sai tham số `format` xuất báo cáo | Gọi `export?format=doc` | Trả `400 Bad Request` (`ProblemDetails`, chỉ hỗ trợ `xlsx` hoặc `pdf`). |
| **TC7-07** | Audit Log lọc bỏ dữ liệu nhạy cảm | Thực hiện tạo/reset mật khẩu user hoặc cập nhật tài khoản | Bản ghi trong `audit_logs` lưu đầy đủ `actor_id`, `action`, `entity_name`, `before_data`, `after_data` nhưng **tuyệt đối không chứa** `passwordHash`, `otpHash`, `token`. |
| **TC7-08** | Tra cứu & Phân trang Audit Log | Admin gọi `GET /api/v1/audit-logs?entityName=Activity&fromUtc=...&toUtc=...&sortBy=createdAt&sortOrder=desc&page=1&pageSize=20` | Trả `200 OK` đúng bộ lọc và thứ tự mới nhất trước. |
| **TC7-09** | Quyền xem Audit Log | Tài khoản `STUDENT` hoặc `STAFF` không có quyền `audit.view` gọi `GET /api/v1/audit-logs` | Trả `403 Forbidden`. |
