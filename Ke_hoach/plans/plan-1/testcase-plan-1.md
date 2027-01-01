# Testcase — Plan 1 (Auth, Trang Chủ & Khung Trang Admin)

| Mã TC | Chức năng | Kịch bản / Dữ liệu đầu vào | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- |
| **TC1-01** | Đăng nhập (Thiếu input) | Để trống ô Email/MSSV hoặc để trống ô Mật khẩu rồi bấm Đăng nhập | FE hiển thị lỗi validation ngay dưới ô nhập, không gọi API; nếu gọi thẳng API trả `400 Bad Request` (`ProblemDetails`). |
| **TC1-02** | Đăng nhập bằng Email đúng | Nhập đúng Email + Mật khẩu của tài khoản hoạt động (`must_change_password = false`) | Trả `200 OK` kèm `accessToken`, `refreshToken`, `user`; FE chuyển về Trang chủ `/`. |
| **TC1-03** | Đăng nhập bằng MSSV đúng | Nhập đúng MSSV (ví dụ `0023412345`) + Mật khẩu đúng | Trả `200 OK` giống TC1-02. |
| **TC1-04** | Đăng nhập sai mật khẩu | Nhập đúng Email/MSSV nhưng sai mật khẩu | Trả `401 Unauthorized` với thông báo chung *"Tài khoản hoặc mật khẩu không chính xác"* (không tiết lộ email có tồn tại hay không). |
| **TC1-05** | Tài khoản bị khóa / xóa mềm | Nhập đúng mật khẩu của tài khoản có `is_locked = true` hoặc `is_deleted = true` | Trả `403 Forbidden` (*"Tài khoản đã bị khóa hoặc vô hiệu hóa"*). |
| **TC1-06** | Đăng nhập lần đầu | Đăng nhập tài khoản mới cấp (`must_change_password = true`) | Trả `200 OK` kèm `mustChangePassword: true`; FE tự chuyển sang `/force-change-password`. Nếu gọi API khác (ví dụ `/api/v1/activities`) trả `403 Forbidden`. |
| **TC1-07** | Đổi mật khẩu yếu | Nhập mật khẩu mới `12345678` (thiếu chữ hoa/ký tự đặc biệt) | Trả `400 Bad Request` yêu cầu đủ chữ hoa, chữ thường, số, ký tự đặc biệt. |
| **TC1-08** | Đổi mật khẩu sai pass cũ | Nhập mật khẩu cũ không khớp | Trả `400 Bad Request` (*"Mật khẩu hiện tại không đúng"*). |
| **TC1-09** | Đổi mật khẩu hợp lệ (Không kẹt `403`) | Nhập đúng mật khẩu cũ + mật khẩu mới mạnh (`Abc@12345`) khi đang ở `must_change_password = true` | Trả `200 OK` kèm **cặp `accessToken` + `refreshToken` mới** (`mustChangePassword: false`); dùng token mới gọi ngay `GET /api/v1/users/me` trả `200 OK` (không bị kẹt `403`). |
| **TC1-10** | Gửi OTP Quên mật khẩu | Nhập Email hợp lệ vào `/forgot-password` và bấm gửi OTP | Trả `200 OK` (thông báo chung), gửi mã OTP 6 số qua SMTP có hiệu lực **5 phút**. |
| **TC1-11** | Rate Limit & Brute-force OTP | Gọi `/login`, `/forgot-password/otp`, hoặc `/reset-password` 6 lần/phút; hoặc nhập sai OTP 5 lần liên tiếp | Lần thứ 6 trả `429 Too Many Requests`; nhập sai OTP 5 lần vô hiệu hóa mã OTP hiện tại. |
| **TC1-12** | Reset pass OTP hết hạn / dùng lại | Nhập mã OTP quá 5 phút hoặc mã đã dùng trước đó | Trả `400 Bad Request` (*"Mã OTP không hợp lệ hoặc đã hết hạn"*). |
| **TC1-13** | Refresh Token Rotation & Khóa tức thì | Dùng lại Refresh Token cũ; Admin khóa user đang đăng nhập | Token cũ trả `401`; user vừa bị khóa gọi API tiếp theo bị chặn `403` **ngay lập tức** (nhờ invalidate `IMemoryCache`). |
| **TC1-14** | `FilesController` Bảo mật & Phân quyền | (1) Chưa login gọi `/files/upload` → `401`; (2) SV upload vào `covers/` → `403`; (3) SV A xin Signed URL `evidences/` của SV B → `403`; (4) Chủ sở hữu/BTC xin Signed URL → `200 OK` | Bảo vệ chặt theo JWT, folder và quyền sở hữu/duyệt. |
| **TC1-15** | Phân quyền phạm vi Khoa (`403`) | `STAFF` chỉ được gán phạm vi Khoa A gọi `CanManageFaculty(facultyB)` / thao tác tài nguyên thuộc Khoa B | Bị chặn `403 Forbidden` (`ProblemDetails`); thao tác trên Khoa A hợp lệ. |
| **TC1-16** | Khung Admin & Responsive | `STUDENT` vào `/admin` bị chặn `403`; mở `/login`, `/`, `/admin` trên `375px` và `1440px` | Không tràn ngang, sidebar admin thu gọn thành drawer trên mobile, không dùng màu Gradient. |
