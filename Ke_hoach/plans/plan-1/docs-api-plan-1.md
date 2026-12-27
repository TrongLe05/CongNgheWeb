# Tài Liệu API — Plan 1 (Authentication & Authorization)

> **Base URL:** `/api/v1/auth` & `/api/v1/files` | **Rate Limit:** `5 requests / 1 phút` (phân vùng theo `IP + identifier`, hỗ trợ `X-Forwarded-For` trên Render) cho `/login`, `/forgot-password/otp`, và `/reset-password`.

---

## 1. Đăng Nhập
- **Endpoint:** `POST /api/v1/auth/login`
- **Auth:** Public.
- **Request Body:**
```json
{
  "identifier": "0023412345",
  "password": "0023412345@Cnkt"
}
```
*(Trường `identifier` chấp nhận cả **Email** hoặc **MSSV**.)*
- **Thành công (`200 OK`):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "d9f8e7a6...",
  "expiresAtUtc": "2026-12-27T10:00:00Z",
  "mustChangePassword": true,
  "user": {
    "id": "9f1c2b3a-...",
    "studentCode": "0023412345",
    "email": "sv@dthu.edu.vn",
    "fullName": "Nguyễn Văn A",
    "roles": ["STUDENT"],
    "permissions": ["activities.view", "registrations.create"]
  }
}
```
- **Các trường hợp lỗi (`ProblemDetails`):**
  - `400 Bad Request`: Thiếu `identifier` hoặc `password`.
  - `401 Unauthorized`: Sai tài khoản hoặc mật khẩu.
  - `403 Forbidden`: Tài khoản đang bị khóa (`is_locked = true`) hoặc đã xóa mềm.
  - `429 Too Many Requests`: Vượt quá 5 lần / 1 phút.

---

## 2. Làm Mới Token (Refresh Token)
- **Endpoint:** `POST /api/v1/auth/refresh`
- **Request Body:** `{ "refreshToken": "d9f8e7a6..." }`
- **Thành công (`200 OK`):** Trả cặp `accessToken` + `refreshToken` mới (thu hồi token cũ).
- **Lỗi:** `401 Unauthorized` (token hết hạn, không tồn tại hoặc đã bị thu hồi), `403 Forbidden` (tài khoản bị khóa).

---

## 3. Đăng Xuất
- **Endpoint:** `POST /api/v1/auth/logout`
- **Auth:** Bearer JWT.
- **Request Body:** `{ "refreshToken": "d9f8e7a6..." }`
- **Thành công (`204 No Content`):** Thu hồi refresh token trong DB.

---

## 4. Đổi Mật Khẩu (Bao Gồm Lần Đăng Nhập Đầu Tiên)
- **Endpoint:** `POST /api/v1/auth/change-password`
- **Auth:** Bearer JWT (được phép gọi ngay cả khi `must_change_password = true`).
- **Request Body:**
```json
{
  "currentPassword": "0023412345@Cnkt",
  "newPassword": "NewStrong@Password1",
  "confirmNewPassword": "NewStrong@Password1"
}
```
- **Thành công (`200 OK`):** Thu hồi refresh token cũ và trả ngay cặp token mới để FE cập nhật session (không bị kẹt `403`):
```json
{
  "message": "Đổi mật khẩu thành công.",
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "a1b2c3d4...",
  "expiresAtUtc": "2026-12-27T12:00:00Z",
  "mustChangePassword": false
}
```
- **Lỗi (`400 Bad Request`):** Sai mật khẩu cũ, mật khẩu mới không khớp xác nhận, hoặc mật khẩu không đủ mạnh (thiếu hoa/thường/số/ký tự đặc biệt).

---

## 5. Gửi Mã OTP Quên Mật Khẩu (Qua Email)
- **Endpoint:** `POST /api/v1/auth/forgot-password/otp`
- **Auth:** Public (Rate Limit **5 lần / 1 phút**).
- **Request Body:** `{ "email": "sv@dthu.edu.vn" }`
- **Thành công (`200 OK`):** `{ "message": "Nếu email tồn tại trong hệ thống, mã OTP (hiệu lực 5 phút) đã được gửi." }`
- **Lỗi:** `400 Bad Request` (sai định dạng email), `429 Too Many Requests` (vượt Rate Limit).

---

## 6. Đặt Lại Mật Khẩu Bằng OTP
- **Endpoint:** `POST /api/v1/auth/reset-password`
- **Auth:** Public.
- **Request Body:**
```json
{
  "email": "sv@dthu.edu.vn",
  "otpCode": "482910",
  "newPassword": "NewStrong@Password1",
  "confirmNewPassword": "NewStrong@Password1"
}
```
- **Thành công (`200 OK`):** `{ "message": "Đặt lại mật khẩu thành công." }` (đánh dấu OTP `is_used = true` và thu hồi toàn bộ refresh token cũ).
- **Lỗi (`400 Bad Request` / `429 Too Many Requests`):** OTP sai (tối đa **5 lần thử** sẽ vô hiệu hóa OTP), OTP quá 5 phút, OTP đã sử dụng, mật khẩu mới không đủ mạnh, hoặc vượt Rate Limit 5 lần/phút.

---

## 7. Tải Tệp & Lấy Signed URL (Supabase Storage — Có Xác Thực JWT/RBAC)

### 7.1. Tải Tệp Lên Bucket `ctxh-storage`
- **Endpoint:** `POST /api/v1/files/upload`
- **Content-Type:** `multipart/form-data`
- **Auth:** Bearer JWT (`avatars` & `evidences`: mọi user đã đăng nhập; `covers`: đòi quyền `activities.create` hoặc `activities.manage`).
- **Form Fields:**
  - `file` *(binary, bắt buộc)*: Ảnh (`image/jpeg`, `image/png`, `image/webp`) hoặc `application/pdf` (tối đa **5MB**).
  - `folder` *(string, bắt buộc)*: Chỉ nhận `avatars`, `covers`, hoặc `evidences`.
  - `activityId` *(UUID, tùy chọn — bắt buộc khi `folder = covers` hoặc `evidences`)*: ID hoạt động để phân thư mục `covers/{activityId}/...` và `evidences/{activityId}/{userId}/...`.
- **Validation:** Kiểm tra MIME + **Magic Bytes**, tối đa **5MB**, chặn `application/pdf` ở `avatars/` và `covers/` (chỉ cho PDF ở `evidences/`), chặn path traversal (`..`).
- **Thành công (`201 Created`):** `{ "bucket": "ctxh-storage", "objectPath": "avatars/{userId}/...", "contentType": "image/png", "sizeBytes": 245120 }`.
- **Lỗi:** `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`.

### 7.2. Lấy Signed URL Xem Tệp
- **Endpoint:** `GET /api/v1/files/signed-url?path={objectPath}`
- **Auth:** Bearer JWT (với `evidences/`, chỉ chủ sở hữu hoặc người có quyền duyệt mới được cấp URL).
- **Thành công (`200 OK`):** `{ "signedUrl": "https://...", "expiresInSeconds": 300 }`.
- **Lỗi:** `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.
