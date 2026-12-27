# Testcase — Plan 0 (Nền Tảng, Supabase DB & Storage, Docker, CI/CD & Deploy)

| Mã TC | Hạng mục | Kịch bản / Dữ liệu đầu vào | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- |
| **TC0-01** | Health Check | Gọi `GET /health` khi DB kết nối bình thường | Trả `200 OK`, body `{ "status": "Healthy", "database": "Connected" }`. |
| **TC0-02** | Health Check (Lỗi DB) | Ngắt kết nối DB hoặc sai `ConnectionStrings__DefaultConnection`, gọi `GET /health` | Trả `503 Service Unavailable`, không crash process, có log lỗi trên Serilog. |
| **TC0-03** | Docker Compose | Chạy `docker compose up --build` từ thư mục gốc | Cả 2 container `api` và `postgres` lên trạng thái `healthy`; mở `http://localhost:5000/health` trả `200 OK`. |
| **TC0-04** | EF Core Migration | Chạy `dotnet ef database update` trên PostgreSQL local và Supabase PostgreSQL | Tạo đủ **21 bảng** + Partial Unique Indexes (`users` `WHERE is_deleted = false`, `social_work_ledger`, `semesters`) + `UNIQUE NULLS NOT DISTINCT` cho `user_roles`, seed đủ 4 vai trò mặc định & bảng mã Permission chuẩn. |
| **TC0-05** | Kiểu dữ liệu `decimal` | Lưu `social_work_days = 0.5` và `1.5` vào bảng `activities` | DB lưu chính xác kiểu `numeric(4,1)`, đọc ra không bị sai số dấu phẩy động. |
| **TC0-06** | Validator Upload (Hợp lệ) | Gọi `FileUploadValidator` / `SupabaseStorageService.UploadAsync` với ảnh `.png` (500KB, đúng Magic Bytes), `folder = "avatars"` | Hợp lệ, file xuất hiện trong bucket `ctxh-storage` tại `avatars/{userId}/...`, trả về `objectPath`. |
| **TC0-07** | Giả mạo Magic Bytes | Đổi đuôi file `.exe` thành `.png` (`Content-Type: image/png`) gửi vào validator | Bị từ chối (`400 Bad Request` — sai Magic Bytes), **không** đẩy lên Supabase Storage. |
| **TC0-08** | Chặn PDF ở `avatars/` & `covers/` | Gửi file `.pdf` hợp lệ vào `folder = "avatars"` hoặc `"covers"` vs `"evidences"` | Từ chối `400` ở `avatars/` & `covers/`; cho phép ở `evidences/`. |
| **TC0-09** | Quá dung lượng & Path Traversal | Gửi file 8MB (> 5MB) hoặc `folder = "../evidences"` / `fileName = "../../a.png"` | Từ chối `400 Bad Request`, chặn tuyệt đối path traversal. |
| **TC0-10** | Global Exception | Gây 1 lỗi chưa bắt (Unhandled Exception) ở môi trường Production | Trả `500 Internal Server Error` chuẩn `ProblemDetails`, **không lộ stack trace** ra response, nhưng ghi đầy đủ log vào Serilog. |
| **TC0-11** | CI/CD & Deploy | Push nhánh lên GitHub, mở PR vào `develop` (đính kèm PR Artifact); kiểm tra Render & Vercel | GitHub Actions (`Backend CI` + `Frontend CI` không bị skip) xanh 100%; URL Render `/health` trả `200 OK`; URL Vercel load trang thành công. |
