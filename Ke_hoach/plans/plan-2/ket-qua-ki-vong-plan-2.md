# Kết Quả Kỳ Vọng — Plan 2 (Dynamic RBAC & Danh Mục Hệ Thống)

Sau khi hoàn thành **Plan 2**, Admin có thể cấu hình toàn bộ phân quyền động và danh mục nền của nhà trường trên giao diện web:

## 1. Trang Quản Lý Vai Trò & Phân Quyền (`/admin/roles`)
- **Giao diện:**
  - Danh sách các Vai trò (hiển thị nhãn `Hệ thống` cho 4 vai trò mặc định `ADMIN`, `ORGANIZER`, `STAFF`, `STUDENT` — ẩn/vô hiệu hóa nút Xóa với vai trò hệ thống).
  - Nút **Tạo vai trò mới** (nhập mã, tên, loại phạm vi `SCHOOL` / `FACULTY` / `EXTERNAL` / `SELF`).
  - Khi bấm chọn 1 vai trò → hiển thị **Ma trận checkbox Permission** nhóm theo từng module (`Users`, `Activities`, `Registrations`, `Attendance`, `Reports`, `Audit`...) và nút **Lưu phân quyền**.
- **Luồng thao tác:** Bật/tắt các checkbox quyền → bấm **Lưu** → gọi `PUT /api/v1/roles/{id}/permissions` → hiển thị thông báo cập nhật thành công.

## 2. Trang Quản Lý Danh Mục (`/admin/catalogs`)
- **Giao diện:** 5 Tab rõ ràng dùng DTHU Kit (không Gradient, Responsive): **Khoa**, **Khóa học**, **Lớp**, **Học kỳ / Năm học**, **Loại hoạt động**.
- **Luồng thao tác:**
  - Mỗi tab có ô tìm kiếm, bộ lọc (ví dụ tab Lớp lọc theo Khoa và Khóa học), bảng phân trang, nút **Thêm mới**, **Sửa**, **Xóa**.
  - Ở tab **Học kỳ**, có nút/công tắc **Đặt làm học kỳ hiện tại** → gọi `PUT /api/v1/semesters/{id}` tự động tắt cờ ở học kỳ cũ.
  - Khi xóa danh mục đang có dữ liệu liên kết → hiển thị thông báo lỗi `409 Conflict` rõ ràng từ Backend.
