# Kết Quả Kỳ Vọng — Plan 1 (Auth, Trang Chủ & Khung Trang Admin)

Sau khi hoàn thành **Plan 1**, người dùng và nhóm phát triển có thể trải nghiệm trực tiếp các màn hình và luồng sau:

## 1. Màn Hình Đăng Nhập (`/login`) — Không có nút Tự đăng ký
- **Giao diện:** 1 ô nhập **Email hoặc MSSV**, 1 ô nhập **Mật khẩu** (có nút ẩn/hiện), nút **Đăng nhập**, và link **Quên mật khẩu?**. Không hiển thị link/trang Đăng ký tài khoản.
- **Luồng thao tác:**
  1. Người dùng nhập Email/MSSV và mật khẩu → bấm **Đăng nhập**.
  2. FE kiểm tra không rỗng → gọi `POST /api/v1/auth/login`.
  3. Nếu đúng và `mustChangePassword = true` → tự động chuyển sang `/force-change-password`.
  4. Nếu đúng và `mustChangePassword = false` → lưu phiên đăng nhập và chuyển về Trang chủ `/`.
  5. Nếu sai hoặc vượt Rate Limit (5 lần/phút) → hiển thị thông báo lỗi rõ ràng từ `ProblemDetails`.

## 2. Màn Hình Quên Mật Khẩu (`/forgot-password`) & Đổi Mật Khẩu Lần Đầu (`/force-change-password`)
- **Quên mật khẩu (2 bước):**
  - Bước 1: Nhập Email → bấm **Gửi mã OTP** → gọi `POST /api/v1/auth/forgot-password/otp` → nhận OTP 6 số qua email (hiệu lực 5 phút).
  - Bước 2: Nhập mã OTP + Mật khẩu mới + Xác nhận mật khẩu → bấm **Đặt lại mật khẩu** → gọi `POST /api/v1/auth/reset-password` → thành công chuyển về `/login`.
- **Đổi mật khẩu lần đầu:** Nhập mật khẩu mặc định hiện tại + mật khẩu mới (có checklist hiển thị độ mạnh: chữ hoa, thường, số, ký tự đặc biệt) → gọi `POST /api/v1/auth/change-password` → mở khóa vào hệ thống.

## 3. Trang Chủ Cơ Bản (`/`)
- Dùng bộ component **DTHU Kit**, màu phẳng (**không Gradient**), responsive mobile/desktop.
- Gồm: Thanh điều hướng trên cùng (Logo **Quản lý hoạt động công tác xã hội**, menu Trang chủ / Hoạt động / Hồ sơ, nút Đăng nhập/Đăng xuất), khu vực giới thiệu quy định tích lũy **8.0 ngày CTXH**, và khu vực danh sách hoạt động nổi bật (sẵn sàng gắn dữ liệu thật từ Plan 4).

## 4. Khung Trang Quản Trị Cơ Bản (`/admin`)
- Chỉ hiển thị mục điều hướng vào `/admin` cho tài khoản có quyền quản trị (Admin, Ban tổ chức, Cán bộ); tài khoản Sinh viên bị chặn `403`.
- Sidebar bên trái tự động lọc hiển thị các mục menu theo `permissions` từ `auth-context` / phiên đăng nhập (Tổng quan, Vai trò & Quyền, Danh mục, Tài khoản, Hoạt động, Điểm danh, Báo cáo, Nhật ký) — sẵn sàng để Plan 2–7 gắn trực tiếp trang con vào mà không sửa layout chung.
