# Kết Quả Kỳ Vọng — Plan 7 (Dashboard, Báo Cáo Excel/PDF & Audit Log)

Sau khi hoàn thành **Plan 7**, hệ thống quản trị có đầy đủ số liệu thống kê trực quan, xuất báo cáo chính thức và nhật ký kiểm toán minh bạch:

## 1. Trang Dashboard Tổng Quan (`/admin`)
- Thay thế các thẻ placeholder của Plan 1 bằng dữ liệu thật từ `GET /api/v1/reports/dashboard`:
  - **4 thẻ KPI:** Tổng số sinh viên, Tổng hoạt động trong học kỳ, Tỷ lệ tham gia trung bình, Tỷ lệ sinh viên đã đạt **≥ 8.0 ngày CTXH**.
  - **Biểu đồ phẳng (không Gradient, dùng màu nhất quán DTHU Kit):** Số lượng hoạt động & lượt tham gia theo từng tháng, và biểu đồ tỷ lệ Đạt / Chưa đạt 8.0 ngày CTXH.
  - Bộ lọc nhanh theo **Học kỳ** và **Khoa** (Cán bộ/BTC Khoa tự động khóa ở Khoa của mình).

## 2. Trang Báo Cáo & Xuất Dữ Liệu (`/admin/reports`)
- Bộ lọc theo **Học kỳ**, **Khoa**, **Lớp**, **Trạng thái hoàn thành (Đạt / Chưa đạt 8.0 ngày)**.
- Hiển thị bảng xem trước danh sách sinh viên (bao gồm cả sinh viên `0.0` ngày CTXH).
- 2 nút tải trực tiếp: **Xuất Excel (`.xlsx`)** và **Xuất PDF (`.pdf`)** → gọi `GET /api/v1/reports/social-work/export?format=xlsx|pdf` và tự động tải file về máy người dùng.

## 3. Trang Nhật Ký Hệ Thống (`/admin/audit-logs`)
- Chỉ hiển thị cho tài khoản có quyền `audit.view` (Admin).
- Bảng nhật ký có bộ lọc theo **Người thao tác**, **Loại đối tượng** (`User`, `Activity`, `Attendance`, `Role`...), **Hành động**, và **Khoảng thời gian**.
- Bấm vào từng dòng sẽ mở modal xem chi tiết dữ liệu **Trước (`before_data`) / Sau (`after_data`)** đã được làm sạch (không lộ mật khẩu/token).
