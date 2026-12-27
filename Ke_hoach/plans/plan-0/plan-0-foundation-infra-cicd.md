# Plan 0: Nền Tảng Hệ Thống, Supabase DB & Storage, Kiểm Thử, CI/CD & Deploy (Vercel + Render)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng toàn bộ nền tảng kỹ thuật chạy được end-to-end (Supabase PostgreSQL + Supabase Storage 1 bucket `ctxh-storage`, Docker Compose `API + PostgreSQL`, Clean Architecture base + Initial DB Schema cho cả 9 module, khung Unit/Integration Test, GitHub Actions CI/CD, và cấu hình deploy Frontend lên Vercel + Backend lên Render) để mở khóa cho Plan 1 và các Plan 2–7 làm song song.

**Architecture:** Modular Monolith trên `.NET 10` Clean Architecture (`Domain` → `Application` → `Infrastructure` → `API`) dùng Hybrid ORM (**EF Core** cho ghi/migration + **Dapper** cho đọc), logging **Serilog**, lỗi chuẩn **`ProblemDetails`**, và 1 bucket **Supabase Storage (`ctxh-storage`)** chia 3 thư mục (`avatars/`, `covers/`, `evidences/`).

**Tech Stack:** .NET 10, Npgsql EF Core, Dapper, Serilog, xUnit + Moq, Docker Compose, Supabase PostgreSQL & Storage, Next.js 16 (`pnpm`), GitHub Actions, Vercel, Render.

**Spec:** [`Ke_hoach/2026-12-27-ctxh-system-design.md`](../../2026-12-27-ctxh-system-design.md)

## Global Constraints
- Backend: Clean Architecture, SOLID, Repository + Unit of Work, PostgreSQL (Supabase + local Docker), EF Core + Dapper, Serilog, `ProblemDetails`, OpenAPI + Scalar (`/scalar/v1`), xUnit + Moq.
- Storage: 1 bucket duy nhất `ctxh-storage` (Private) chia thư mục `avatars/`, `covers/`, `evidences/`; không bao giờ lộ Supabase Service Key ra Frontend.
- Frontend: Next.js 16 + `pnpm` + DTHU Kit (`dthu-ui`), Responsive, không dùng Gradient.
- Git: Làm trên feature branch, không tự ý `git commit` khi chưa được người dùng cho phép.

## Review Focus
- Kết nối Supabase PostgreSQL qua Transaction Pooler (`Port 6543` hoặc Direct `5432`) bị lỗi SSL/prepared statements nếu thiếu `SSL Mode=Require` trong connection string.
- Container API trên Render cần bind `PORT` động (`ASPNETCORE_URLS=http://+:${PORT:-8080}`) và có endpoint `/health` để Render health-check pass.
- File upload sai MIME type / Magic Bytes, gửi PDF vào `avatars/` hoặc `covers/`, hoặc vượt dung lượng (> 5MB) phải bị từ chối `400 ProblemDetails` trước khi đẩy lên Supabase Storage.
- `docker compose up` phải khởi chạy được cả `api` và `postgres` (tắt `UseHttpsRedirection()` khi chạy sau reverse proxy / Docker HTTP nội bộ để tránh redirect vòng lặp).
- Global exception handler không được làm lộ stack trace ở môi trường Production nhưng vẫn log đầy đủ vào Serilog.

---

### Task 1: Cấu hình Docker (`Dockerfile`, `docker-compose.yml`), `.env.example`, Health Check & Test Packages

**Files:**
- Create: `backend/Dockerfile`
- Create: `docker-compose.yml`
- Modify: `.env.example` (xóa mục thừa SQL Server, Redis, NextAuth; bổ sung Supabase DB/Storage, SMTP OTP, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`)
- Modify: `backend/CongNgheWeb.API/Program.cs` (thêm `public partial class Program { }`, Serilog, `ProblemDetails`, `GET /health`, tắt `UseHttpsRedirection()` khi chạy Docker/Render)
- Modify: `backend/CongNgheWeb.UnitTest/CongNgheWeb.UnitTest.csproj` (cài `Moq`, thêm ProjectReference `Infrastructure`) & `backend/CongNgheWeb.IntegrationTest/CongNgheWeb.IntegrationTest.csproj` (cài `Microsoft.AspNetCore.Mvc.Testing`)
- Test: `backend/CongNgheWeb.IntegrationTest/HealthCheckTests.cs`

**Interfaces:**
- Produces: `GET /health` trả về `200 OK` `{ "status": "Healthy", "database": "Connected", "timestampUtc": "..." }`, `docker compose up` chạy `api` + `postgres`.

- [ ] **Step 1: Write failing integration test for `/health`**
  Viết `HealthCheckTests.GetHealth_Returns200Ok` dùng `WebApplicationFactory<Program>` kiểm tra `GET /health` trả về `HttpStatusCode.OK` và đúng schema JSON.
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.IntegrationTest --filter HealthCheckTests` → Expected: FAIL (404).
- [ ] **Step 3: Configure `/health`, Serilog, `ProblemDetails`, `Dockerfile` (multi-stage .NET 10, bind `PORT` cho Render), `docker-compose.yml` (`api` + `postgres:16-alpine`), và dọn sạch `.env.example`**
- [ ] **Step 4: Run test & verify Docker build**
  Run: `dotnet test backend/CongNgheWeb.IntegrationTest --filter HealthCheckTests` → Expected: PASS.

---

### Task 2: Khởi tạo toàn bộ 21 Domain Entities, Shared Interfaces & EF Core Initial Migration (PostgreSQL / Supabase)

**Files:**
- Create: `backend/CongNgheWeb.Domain/Common/BaseEntity.cs`
- Create: `backend/CongNgheWeb.Domain/Entities/*.cs` (đầy đủ **21 bảng** theo Mục 5 của Spec: `Faculty`, `Cohort`, `ClassRoom`, `Semester`, `ActivityCategory`, `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, `RefreshToken`, `PasswordResetOtp`, `Activity`, `ActivityWhitelist`, `ActivityRegistration`, `AttendanceSession`, `AttendanceRecord`, `AttendanceAppeal`, `SocialWorkLedger`, `Notification`, `AuditLog` — kèm đủ các cột `rejection_reason`, `cancellation_reason`, `cancel_reviewer_note`, `reviewer_note`, `reviewed_at`, `expires_at`, `is_revoked`)
- Create: `backend/CongNgheWeb.Application/Common/Interfaces/IRepository.cs`, `IUnitOfWork.cs`, `IDbConnectionFactory.cs`, `IRealtimePublisher.cs`, `IAuditWriter.cs`, `IMandatoryAssignmentService.cs`, `IPermissionCacheInvalidator.cs`, `PagedResult.cs`
- Create: `backend/CongNgheWeb.Infrastructure/Persistence/AppDbContext.cs`, `Configurations/*.cs` (Partial Unique Index cho `users` `WHERE is_deleted = false`, `social_work_ledger` `WHERE entry_type IN ('ACTIVITY_COMPLETED', 'APPEAL_APPROVED')`, `semesters` `WHERE is_current = true`, và `UNIQUE NULLS NOT DISTINCT` cho `user_roles`), `UnitOfWork.cs`, `NpgsqlConnectionFactory.cs`, `DbSeeder.cs` (seed 4 default roles, bảng mã Permission chuẩn và tài khoản Admin mẫu)
- Test: `backend/CongNgheWeb.UnitTest/Persistence/ModelConfigurationTests.cs`

**Interfaces:**
- Produces: `IRepository<T>`, `IUnitOfWork`, `IDbConnectionFactory.CreateConnectionAsync()`, `IRealtimePublisher` (no-op default cho Plan 6), `IAuditWriter` (no-op default cho Plan 7), `IMandatoryAssignmentService` (no-op default cho Plan 5), `IPermissionCacheInvalidator`, `PagedResult<T>`, Initial Migration áp được lên cả local Postgres và Supabase Postgres.

- [ ] **Step 1: Write failing unit test checking all 21 entity constraints (`social_work_days` `numeric(4,1)`, Partial Unique Indexes trên `users`/`social_work_ledger`/`semesters`, `UNIQUE NULLS NOT DISTINCT` trên `user_roles`)**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter ModelConfigurationTests` → Expected: FAIL.
- [ ] **Step 3: Implement 21 Domain Entities, EF Core Fluent Configurations, Repository + UnitOfWork, Dapper `NpgsqlConnectionFactory`, `DbSeeder`, và tạo Initial Migration (`dotnet ef migrations add InitialSchema`)**
- [ ] **Step 4: Run tests & verify migration script**
  Run: `dotnet test backend/CongNgheWeb.UnitTest` → Expected: PASS.

---

### Task 3: Tích hợp Supabase Storage Service (1 Bucket `ctxh-storage` chia thư mục `avatars/`, `covers/`, `evidences/`)

> *Lưu ý tránh phụ thuộc vòng với Plan 1:* Plan 0 chỉ xây dựng `IFileStorageService`, `SupabaseStorageService`, validator **Magic Bytes** & unit test. Endpoint HTTP `FilesController` có `[Authorize]` + kiểm tra quyền RBAC sẽ đặt ở cuối **Plan 1** ngay sau khi hoàn thiện Auth.

**Files:**
- Create: `backend/CongNgheWeb.Application/Common/Interfaces/IFileStorageService.cs`
- Create: `backend/CongNgheWeb.Infrastructure/Storage/FileUploadValidator.cs`, `SupabaseStorageService.cs`
- Test: `backend/CongNgheWeb.UnitTest/Storage/FileValidationTests.cs`

**Interfaces:**
- Produces:
  - `IFileStorageService.UploadAsync(Stream file, string folder, string fileName, string contentType, CancellationToken ct)`
  - `IFileStorageService.CreateSignedUrlAsync(string objectPath, int expiresInSeconds, CancellationToken ct)`

- [ ] **Step 1: Write failing unit tests for MIME + **Magic Bytes** validation, chặn `application/pdf` ở `avatars/` & `covers/` (chỉ cho PDF ở `evidences/`), max size 5MB, và chặn path traversal (`../`)**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter FileValidationTests` → Expected: FAIL.
- [ ] **Step 3: Implement `FileUploadValidator` và `SupabaseStorageService` gọi Supabase Storage REST API bằng `SUPABASE_SERVICE_ROLE_KEY`**
- [ ] **Step 4: Run unit tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter FileValidationTests` → Expected: PASS.

---

### Task 4: Thiết lập Quy trình Kiểm thử, CI/CD (GitHub Actions), PR Artifacts & Cấu hình Deploy (Render + Vercel)

**Files:**
- Verify: `.github/workflows/ci.yml` (đã sửa `-f "package.json"` và pin `pnpm@12.18.0`), `.github/pull_request_template.md`
- Create: `render.yaml` (cấu hình Render Web Service chạy `backend/Dockerfile`, `healthCheckPath: /health`, env vars tham chiếu Supabase & JWT)
- Create: `frontend/vercel.json` (cấu hình security headers cơ bản & kết nối `NEXT_PUBLIC_API_URL`)
- Create: `frontend/src/lib/api-client.ts` (Fetch/Axios wrapper chuẩn hóa JWT + `ProblemDetails` cho toàn bộ FE)
- Create: `Docs/deploy-guide.md` (hướng dẫn từng bước tạo Supabase DB + bucket `ctxh-storage`, nối Render cho Backend, Vercel cho Frontend, và hướng dẫn dùng **Pull Request Artifacts**)

**Interfaces:**
- Produces: `apiClient` trong `frontend/src/lib/api-client.ts`, cấu hình deploy `render.yaml` + `frontend/vercel.json`, pipeline CI xanh.

- [ ] **Step 1: Tạo `render.yaml`, `frontend/vercel.json`, `frontend/src/lib/api-client.ts`, và xác minh `.github/workflows/ci.yml` + `.github/pull_request_template.md`**
- [ ] **Step 2: Viết `Docs/deploy-guide.md` hướng dẫn thiết lập Supabase (DB + bucket `ctxh-storage` Private + RLS), Render (Backend Docker), Vercel (Frontend Next.js), và đính kèm PR Artifacts**
- [ ] **Step 3: Chạy kiểm chứng toàn bộ build & test (PowerShell 5.1)**
  Run: `dotnet build backend --configuration Release; dotnet test backend; Set-Location frontend; pnpm lint; pnpm build` → Expected: Tất cả PASS.
