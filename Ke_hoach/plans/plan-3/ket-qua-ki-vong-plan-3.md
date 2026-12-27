# Kết Quả Kỳ Vọng — Plan 3 (Quản Lý Tài Khoản, Import Excel/CSV & Hồ Sơ Sinh Viên)

Sau khi hoàn thành **Plan 3**, hệ thống có trọn vẹn luồng quản lý người dùng (Admin) và trang hồ sơ cá nhân của sinh viên:

## 1. Trang Quản Lý Tài Khoản (`/admin/users`)
- **Giao diện:** Bảng danh sách người dùng có tìm kiếm (MSSV/Tên/Email), lọc theo Khoa, Lớp, Vai trò, Trạng thái (Hoạt động / Đã khóa), phân trang.
- **Các nút thao tác:**
  - **Thêm tài khoản lẻ:** Mở modal nhập thông tin + chọn Vai trò + chọn chế độ mật khẩu mặc định (`<MSSV>@<MãKhoa>` hoặc ngẫu nhiên mạnh) → gọi `POST /api/v1/users`.
  - **Import Excel / CSV theo lớp:** Chọn Lớp + chọn chế độ mật khẩu + chọn file `.xlsx`/`.csv` → bấm **Import** → gọi `POST /api/v1/users/import` → hiển thị bảng kết quả (số dòng thành công, chi tiết dòng lỗi, nút tải danh sách mật khẩu tạm nếu chọn ngẫu nhiên).
  - **Sửa thông tin & Phân vai trò:** Admin sửa được toàn bộ thông tin tài khoản (kể cả MSSV, Khoa, Lớp, Khóa học) → gọi `PUT /api/v1/users/{id}`; riêng mục **Gán/Sửa Vai trò & Phạm vi Khoa** gọi `PUT /api/v1/users/{userId}/roles` (Plan 2).
  - **Khóa / Mở khóa**, **Reset mật khẩu**, **Xóa mềm** → gọi các API tương ứng kèm hộp thoại xác nhận.

## 2. Trang Hồ Sơ Cá Nhân (`/profile`)
- **Khu vực thông tin cá nhân:**
  - Hiển thị MSSV, Khoa, Lớp, Khóa học ở chế độ **chỉ đọc**.
  - Cho phép sinh viên tải ảnh đại diện (gọi `POST /api/v1/files/upload` vào `avatars/`), sửa **Địa chỉ**, **Số điện thoại** (gọi `PATCH /api/v1/users/me`), và mở form **Đổi mật khẩu** (gọi `POST /api/v1/auth/change-password`).
  - Nếu tài khoản có quyền quản trị → hiển thị nút nổi bật **Vào Trang Quản Trị (`/admin`)**.
- **Khu vực Tiến độ & Lịch sử tham gia (Phong cách lịch sử trận đấu như Valorant):**
  - Thanh tiến độ phẳng (không Gradient) hiển thị `X / 8.0 ngày CTXH` và trạng thái **Đạt / Chưa đạt**.
  - Danh sách thẻ lịch sử gọi từ `GET /api/v1/users/me/social-work-summary`:
    - Thẻ **xanh lá phẳng** cho hoạt động hoàn thành (hiện `+0.5 ngày`, `+1.0 ngày`...).
    - Thẻ **đỏ phẳng** kèm nhãn **Cảnh báo trừ điểm rèn luyện** cho hoạt động bắt buộc hoặc đã đăng ký nhưng vắng mặt (`ABSENT`).
    - Thẻ **xám/trung tính** cho hoạt động đã hủy hợp lệ hoặc xin phép vắng được duyệt (`EXCUSED`).
