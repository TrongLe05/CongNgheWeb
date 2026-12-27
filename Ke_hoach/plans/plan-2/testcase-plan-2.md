# Testcase — Plan 2 (Dynamic RBAC & Danh Mục Hệ Thống)

| Mã TC | Chức năng | Kịch bản / Dữ liệu đầu vào | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- |
| **TC2-01** | Tạo Role mới | Admin tạo Role `CLUB_LEADER` (`scopeType: FACULTY`) | Trả `201 Created`, lưu DB với `is_system = false`. |
| **TC2-02** | Xóa / Sửa `code`/`scopeType` Role hệ thống | Admin gọi `DELETE` hoặc sửa `code`/`scopeType` của `ADMIN`/`STUDENT` (`is_system = true`) | Trả `409 Conflict` (*"Không thể xóa hoặc sửa mã/phạm vi của vai trò hệ thống"*). |
| **TC2-03** | Chống tự khóa Admin & Cache tức thì | Gỡ `roles.manage` khỏi `ADMIN` hoặc gỡ vai trò `ADMIN` khỏi Admin cuối cùng; sửa quyền của role `STAFF` | Gỡ quyền/Admin cuối cùng trả `409 Conflict`; sửa quyền `STAFF` gọi `IPermissionCacheInvalidator` có hiệu lực ngay ở request tiếp theo. |
| **TC2-04** | Gán đa vai trò + phạm vi Khoa | Gán cho User X đồng thời `STAFF` (Khoa CNTT) + `ORGANIZER` (Khoa Kinh tế) | Trả `200 OK`; quyền và phạm vi Khoa của User X được hợp nhất (union). |
| **TC2-05** | Không đủ quyền RBAC | Sinh viên hoặc Cán bộ không có `roles.manage` gọi `POST /api/v1/roles` | Trả `403 Forbidden` (`ProblemDetails`). |
| **TC2-06** | Tạo Khoa trùng mã | Tạo Khoa có `code = "cnkt"` khi đã tồn tại `"Cnkt"` | Trả `409 Conflict` (*"Mã khoa đã tồn tại"*). |
| **TC2-07** | Xóa Khoa đang có Lớp/SV | Gọi `DELETE /api/v1/faculties/{id}` khi Khoa đang có lớp trực thuộc | Trả `409 Conflict` (*"Không thể xóa khoa đang có dữ liệu liên kết"*), không lỗi 500. |
| **TC2-08** | Đặt Học kỳ hiện tại | Tạo/cập nhật Học kỳ B với `isCurrent = true` khi Học kỳ A đang `isCurrent = true` | Trả `200 OK`; trong 1 transaction Học kỳ A tự chuyển `isCurrent = false`, chỉ duy nhất Học kỳ B `true`. |
| **TC2-09** | Tạo Lớp sai Khoa/Khóa | Gọi `POST /api/v1/classes` với `facultyId` không tồn tại | Trả `404 Not Found` (`ProblemDetails`). |
| **TC2-10** | Tìm kiếm, Sắp xếp & Quyền xem Catalogs | SV gọi `GET /api/v1/classes?facultyId=...&search=CNTT&sortBy=code&sortOrder=asc&page=1&pageSize=10` vs `POST /api/v1/classes` | `GET` trả `200 OK` đúng bộ lọc/sắp xếp/phân trang; `POST` trả `403 Forbidden`. |
