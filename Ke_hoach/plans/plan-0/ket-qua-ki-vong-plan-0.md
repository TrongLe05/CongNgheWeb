# Kết Quả Kỳ Vọng — Plan 0 (Nền Tảng, Supabase, Docker, CI/CD & Deploy)

Sau khi hoàn thành **Plan 0**, toàn bộ nền tảng kỹ thuật của dự án phải đạt các trạng thái sau:

## 1. Môi trường Chạy & Cơ Sở Dữ Liệu
- Chạy `docker compose up` ở máy bất kỳ thành viên nào sẽ khởi chạy đồng thời **Backend API (.NET 10)** và **PostgreSQL** mà không cần cài đặt thủ công phức tạp.
- Mở trình duyệt vào `/scalar/v1` (Development) hiển thị giao diện tài liệu API tương tác **Scalar**.
- Kết nối được tới **Supabase PostgreSQL**, chạy migration tạo thành công đủ **21 bảng dữ liệu** (kèm Partial Unique Index và `UNIQUE NULLS NOT DISTINCT`) và seed sẵn 4 vai trò mặc định (`ADMIN`, `ORGANIZER`, `STAFF`, `STUDENT`) + bảng mã Permission chuẩn + tài khoản Admin khởi tạo.

## 2. Lưu Trữ File (Supabase Storage Service)
- Trên Supabase Dashboard có **1 bucket duy nhất `ctxh-storage`** (Private).
- `SupabaseStorageService` và `FileUploadValidator` (kiểm tra MIME + Magic Bytes, chặn PDF ở `avatars/`/`covers/`, chặn path traversal) hoạt động và pass 100% Unit Test; sẵn sàng gắn vào `FilesController` ở cuối Plan 1 sau khi có Auth.

## 3. Kiểm Thử, CI/CD & Deploy
- Lệnh `dotnet test backend` (Backend) và `pnpm lint; pnpm build` (Frontend trên PowerShell 5.1) đều chạy thành công, không có lỗi.
- GitHub Actions tự động chạy build + test mỗi khi push hoặc tạo PR vào `develop` / `main`.
- Đã có file `render.yaml`, `frontend/vercel.json`, `Docs/deploy-guide.md`:
  - Backend deploy được lên **Render** qua `backend/Dockerfile`, endpoint `/health` phản hồi `200 OK`.
  - Frontend deploy được lên **Vercel**, kết nối được tới `NEXT_PUBLIC_API_URL` của Render.
- `frontend/src/lib/api-client.ts` sẵn sàng để Plan 1–7 gọi API có tự động gắn JWT và đọc lỗi `ProblemDetails`.
