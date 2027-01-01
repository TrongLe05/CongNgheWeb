# Testcase — Plan 3 (Quản Lý Tài Khoản, Import Excel/CSV & Hồ Sơ Sinh Viên)

| Mã TC | Chức năng | Kịch bản / Dữ liệu đầu vào | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- |
| **TC3-01** | Tạo tài khoản lẻ | Admin tạo SV mới (`MSSV: 0023412345`, Khoa `Cnkt`, chọn chế độ mật khẩu `MSSV_AT_FACULTY`) | Trả `201 Created`, mật khẩu mặc định là `0023412345@Cnkt` (băm BCrypt), `must_change_password = true`. |
| **TC3-02** | Tạo tài khoản chế độ ngẫu nhiên | Admin chọn chế độ `RANDOM_STRONG` | Mật khẩu sinh ra đạt chuẩn mạnh (≥ 8 ký tự, hoa, thường, số, ký tự đặc biệt), trả về 1 lần trong báo cáo tạo. |
| **TC3-03** | Import Excel/CSV theo lớp | Upload file Excel 50 SV đúng định dạng cho lớp `DHCNTT23A` | Trả `200 OK` báo `importedCount: 50`, `failedCount: 0`; tất cả có `must_change_password = true`. |
| **TC3-04** | Import Excel có dòng lỗi | File có dòng 4 trùng Email và dòng 7 trùng MSSV | Trả báo cáo lỗi chi tiết theo từng số dòng (`rowNumber: 4`, `rowNumber: 7`) với nguyên nhân cụ thể. |
| **TC3-05** | Admin sửa đầy đủ thông tin | Admin gọi `PUT /api/v1/users/{id}` sửa MSSV, Khoa, Lớp, Khóa, Họ tên, Email | Trả `200 OK`, dữ liệu cập nhật đầy đủ. |
| **TC3-06** | Chặn tự khóa/xóa & Admin cuối cùng | Admin tự khóa/xóa mình HOẶC khóa/xóa tài khoản `ADMIN` hoạt động cuối cùng | Trả `409 Conflict`; khi khóa/xóa tài khoản khác thì thu hồi Refresh Token + gọi `IPermissionCacheInvalidator` ngay lập tức. |
| **TC3-07** | Xóa mềm tài khoản | Admin gọi `DELETE /api/v1/users/{otherId}` | Trả `204 No Content`, DB giữ bản ghi với `is_deleted = true`, `deleted_at != null`; user bị chặn ngay lập tức. |
| **TC3-08** | SV tự cập nhật hồ sơ hợp lệ | SV gọi `PATCH /api/v1/users/me` sửa `avatarUrl` (`avatars/{myId}/avt.png`), `phone`, `address` | Trả `200 OK`, cập nhật đúng 3 trường. |
| **TC3-09** | SV cố giả mạo `avatarUrl` hoặc sửa MSSV/Khoa | SV gửi `avatarUrl = "evidences/other/a.jpg"` / `"../x.png"` / `"https://evil.com/a.png"` hoặc gửi thêm `studentCode`, `facultyId` | `avatarUrl` sai prefix trả `400 Bad Request`; các trường định danh bị bỏ qua hoàn toàn. |
| **TC3-10** | Tiến độ & Lịch sử kiểu trận đấu | SV có 2 hoạt động `COMPLETED` (`0.5` + `1.0` ngày) và 1 hoạt động bắt buộc `ABSENT` | `GET /api/v1/users/me/social-work-summary` trả `totalDays: 1.5`, `targetDays: 8.0`, `isCompleted: false`; item `COMPLETED` có `visualState: "WIN_GREEN"`, item `ABSENT` có `visualState: "LOSS_RED"` + `hasDisciplineWarning: true`. |
| **TC3-11** | Nút vào Trang Quản trị ở Hồ sơ | Mở `/profile` bằng tài khoản `STUDENT` vs `ADMIN`/`STAFF` | `STUDENT` không thấy nút vào `/admin`; `ADMIN`/`ORGANIZER`/`STAFF` thấy nút điều hướng vào `/admin`. |
| **TC3-12** | Tải Template Import & Gán Bắt Buộc | (1) Gọi `GET /api/v1/users/import-template`; (2) Tạo lẻ hoặc import SV mới vào Khoa có hoạt động bắt buộc sắp diễn ra | (1) Trả file `.xlsx` hợp lệ đủ 5 cột chuẩn; (2) Gọi đúng `IMandatoryAssignmentService.AssignStudentToUpcomingMandatoryActivitiesAsync` cho từng SV mới. |
