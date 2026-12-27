# Hướng Dẫn Triển Khai (Supabase + Render + Vercel + GitHub Actions)

Tài liệu này hướng dẫn từng bước thiết lập hạ tầng cho hệ thống **Quản Lý Hoạt Động Công Tác Xã Hội (CTXH)** gồm:
- **Database & Storage:** Supabase (PostgreSQL + Private Bucket `ctxh-storage`)
- **Backend API (.NET 10):** Render (`https://api.cnw.tomhum07.me`)
- **Frontend (Next.js 16):** Vercel
- **CI/CD & PR Artifacts:** GitHub Actions

---

## 1. Thiết Lập Supabase (PostgreSQL + Storage)

### 1.1. Cơ sở dữ liệu PostgreSQL
1. Tạo project trên [Supabase Dashboard](https://supabase.com/dashboard).
2. Vào **Connect → Connection String**, chọn **Session Pooler** (Port `5432`) hoặc **Transaction Pooler** (Port `6543`).
3. Thêm bắt buộc `SSL Mode=Require;Trust Server Certificate=true;` vào cuối chuỗi kết nối `ConnectionStrings__DefaultConnection`. Nếu dùng **Transaction Pooler (Port `6543`)**, thêm thêm `No Reset On Close=true;` để tránh lỗi prepared statement/reset trên Supavisor.
4. Chạy migration EF Core (khuyến nghị trỏ qua **Session Pooler / Direct Port `5432`**) để tạo đủ 21 bảng và các Partial Unique Index:
   ```powershell
   dotnet ef database update --project backend/CongNgheWeb.Infrastructure --startup-project backend/CongNgheWeb.API
   ```

### 1.2. Supabase Storage (1 Private Bucket `ctxh-storage`)
1. Vào **Storage → New bucket**:
   - **Bucket name:** `ctxh-storage`
   - **Public bucket:** Tắt (**Private**)
   - **File size limit:** `5 MB`
   - **Allowed MIME types:** `image/jpeg, image/png, image/webp, application/pdf`
2. Lấy `Url` (`https://<project-ref>.supabase.co`) và `ServiceRoleKey` (`service_role` / `sb_secret_...`) trong **Project Settings → API Keys**.
3. **Tuyệt đối không lộ `ServiceRoleKey` ra Frontend**; toàn bộ upload và cấp Signed URL đều đi qua Backend API.

---

## 2. Triển Khai Backend Lên Render

Dự án đã có sẵn [`render.yaml`](../render.yaml) và [`backend/Dockerfile`](../backend/Dockerfile).

1. Đăng nhập [Render Dashboard](https://dashboard.render.com) → **New → Blueprint** (hoặc **Web Service** chọn repo và `Dockerfile Path: ./backend/Dockerfile`, `Docker Context: ./backend`).
2. Thiết lập Custom Domain: `api.cnw.tomhum07.me` (trỏ CNAME DNS về Render).
3. Khai báo các biến môi trường bí mật (Environment Variables):
   - `ASPNETCORE_ENVIRONMENT=Production`
   - `ConnectionStrings__DefaultConnection` *(Supabase PostgreSQL)*
   - `Supabase__Url`
   - `Supabase__ServiceRoleKey`
   - `Supabase__StorageBucket=ctxh-storage`
   - `JwtSettings__Secret` *(>= 32 ký tự)*
   - `Smtp__Username`, `Smtp__Password`, `Smtp__FromEmail`
   - `Cors__AllowedOrigins` *(URL domain Frontend Vercel, cách nhau dấu phẩy)*
4. Kiểm tra health check: mở `https://api.cnw.tomhum07.me/health` → trả về `200 OK` `{ "status": "Healthy", "database": "Connected", ... }`.

---

## 3. Triển Khai Frontend Lên Vercel

Dự án đã có sẵn [`frontend/vercel.json`](../frontend/vercel.json).

1. Vào [Vercel Dashboard](https://vercel.com) → **Add New Project** → chọn repository.
2. Đặt **Root Directory:** `frontend`.
3. Khai báo Environment Variables:
   - `NEXT_PUBLIC_API_URL=https://api.cnw.tomhum07.me/api/v1`
   - `NEXT_PUBLIC_SIGNALR_URL=https://api.cnw.tomhum07.me/hubs/ctxh`
   - `NEXT_PUBLIC_APP_URL=https://<your-vercel-domain>`
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=<your-google-maps-key>`
4. Deploy và kiểm tra kết nối tới Backend (`CORS` phải chứa đúng domain Vercel).

---

## 4. Chạy Cục Bộ Bằng Docker Compose

```powershell
Copy-Item .env.example .env
docker compose up --build
```
- API chạy tại `http://localhost:5000`
- Tài liệu API Scalar (Development): `http://localhost:5000/scalar/v1`
- Health check: `http://localhost:5000/health`

---

## 5. Quy Trình CI/CD & Pull Request Artifacts

1. Mọi thay đổi đều thực hiện trên `feature branch` riêng và mở PR vào `develop`.
2. GitHub Actions ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) tự động chạy `Backend CI (.NET 10)` và `Frontend CI (Next.js)` trên mỗi lần push/PR.
3. Khi tạo PR:
   - Điền đầy đủ [`.github/pull_request_template.md`](../.github/pull_request_template.md).
   - Bật **Pull Request Artifacts** trong *GitHub Feature Preview* để đính kèm ảnh chụp Trước/Sau UI và kết quả chạy test.
