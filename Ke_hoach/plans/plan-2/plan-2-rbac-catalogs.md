# Plan 2: Dynamic RBAC & Quản Lý Danh Mục Hệ Thống (Song Song)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện phân hệ quản trị **Dynamic RBAC** (quản lý Role, ma trận Permission theo module, gán đa vai trò kèm phạm vi Khoa) và **Danh mục hệ thống** (`Faculties`, `Classes`, `Cohorts`, `Semesters`, `ActivityCategories`) cả Backend lẫn Frontend.

**Architecture:** Độc lập hoàn toàn trong `Application/Features/Roles`, `Application/Features/Catalogs`, `API/Controllers/RolesController.cs` (chứa luôn route `PUT /api/v1/users/{userId}/roles` để không đụng file `UsersController.cs` của Plan 3), 5 controllers danh mục riêng (`FacultiesController`, `ClassesController`, `CohortsController`, `SemestersController`, `ActivityCategoriesController`), và trang con `/admin/roles`, `/admin/catalogs` cắm vào `AdminShell` của Plan 1.

**Tech Stack:** .NET 10, EF Core + Dapper, xUnit + Moq, Next.js 16, DTHU Kit (`dthu-ui`).

**Spec:** [`Ke_hoach/2026-12-27-ctxh-system-design.md`](../../2026-12-27-ctxh-system-design.md)

## Global Constraints
- Không được xóa hoặc sửa `code` / `scope_type` của 4 vai trò hệ thống (`is_system = true`: `ADMIN`, `ORGANIZER`, `STAFF`, `STUDENT`).
- Không được gỡ vai trò `ADMIN` khỏi tài khoản Admin hoạt động cuối cùng hoặc gỡ quyền `roles.manage` khỏi `ADMIN`.
- Mọi thao tác thay đổi `role_permissions` hoặc `user_roles` phải gọi `IPermissionCacheInvalidator` để xóa cache ngay lập tức.
- Endpoint `GET` của Catalogs mở cho mọi người dùng đã đăng nhập (phục vụ dropdown lọc hoạt động/hồ sơ); `POST`/`PUT`/`DELETE` đòi quyền `catalogs.manage`.
- Mọi endpoint danh sách hỗ trợ `page`, `pageSize`, `search`, `sortBy`, `sortOrder`.

## Review Focus
- Xóa `Faculty` hoặc `Cohort` đang có `Class`/`User`/`Activity` tham chiếu phải trả `409 Conflict` thay vì lỗi 500 FK violation.
- Gỡ quyền `roles.manage` khỏi chính vai trò `ADMIN` cuối cùng phải bị chặn để tránh tự khóa hệ thống.
- `faculties.code` trùng nhau (không phân biệt hoa thường, ví dụ `Cnkt` vs `cnkt`) phải trả `409 Conflict`.
- Chỉ được có duy nhất 1 `Semester` đặt `is_current = true` tại một thời điểm (cập nhật trong 1 transaction).
- Thay đổi `role_permissions` phải có hiệu lực ở lần cấp/refresh token hoặc kiểm tra quyền kế tiếp mà không cần restart API.

---

### Task 1: Backend Dynamic RBAC — CRUD Roles, Permission Matrix & User Role Assignment

**Files:**
- Create: `backend/CongNgheWeb.Application/Features/Roles/DTOs/RoleDtos.cs`
- Create: `backend/CongNgheWeb.Application/Features/Roles/Services/IRoleService.cs`, `RoleService.cs`
- Create: `backend/CongNgheWeb.API/Controllers/RolesController.cs`, `PermissionsController.cs`
- Test: `backend/CongNgheWeb.UnitTest/Roles/RoleServiceTests.cs`

**Interfaces:**
- Consumes: `IUnitOfWork`, `IRepository<Role>`, `IRepository<Permission>`, `IPermissionCacheInvalidator`, `HasPermissionAttribute` (Plan 0 & 1).
- Produces: `GET/POST/PUT/DELETE /api/v1/roles`, `GET /api/v1/roles/{id}` (kèm `permissionIds[]`), `GET /api/v1/permissions`, `PUT /api/v1/roles/{id}/permissions`, `PUT /api/v1/users/{userId}/roles` *(đặt trong `RolesController.cs` để tránh conflict với Plan 3)*.

- [ ] **Step 1: Write failing unit tests for preventing deletion of system roles, preventing removing `roles.manage` from `ADMIN`, và gán đa vai trò kèm `faculty_id`**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter RoleServiceTests` → Expected: FAIL.
- [ ] **Step 3: Implement `RoleService`, `RolesController`, và `PermissionsController`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter RoleServiceTests` → Expected: PASS.

---

### Task 2: Backend Catalogs — CRUD Khoa, Lớp, Khóa Học, Học Kỳ & Loại Hoạt Động

**Files:**
- Create: `backend/CongNgheWeb.Application/Features/Catalogs/DTOs/CatalogDtos.cs`
- Create: `backend/CongNgheWeb.Application/Features/Catalogs/Services/ICatalogService.cs`, `CatalogService.cs`
- Create: `backend/CongNgheWeb.API/Controllers/FacultiesController.cs`, `ClassesController.cs`, `CohortsController.cs`, `SemestersController.cs`, `ActivityCategoriesController.cs`
- Test: `backend/CongNgheWeb.UnitTest/Catalogs/CatalogServiceTests.cs`

**Interfaces:**
- Consumes: `IUnitOfWork`, `IDbConnectionFactory` (Dapper cho truy vấn danh sách có lọc/phân trang).
- Produces: CRUD RESTful cho `/api/v1/faculties`, `/api/v1/classes`, `/api/v1/cohorts`, `/api/v1/semesters`, `/api/v1/activity-categories`.

- [ ] **Step 1: Write failing unit tests for duplicate faculty code (`409`), single `is_current = true` semester toggle, và chặn xóa danh mục đang được tham chiếu**
- [ ] **Step 2: Run test to verify it fails**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter CatalogServiceTests` → Expected: FAIL.
- [ ] **Step 3: Implement `CatalogService` và 5 Controllers chuẩn RESTful + `ProblemDetails`**
- [ ] **Step 4: Run tests**
  Run: `dotnet test backend/CongNgheWeb.UnitTest --filter CatalogServiceTests` → Expected: PASS.

---

### Task 3: Frontend — Trang Quản Lý Role/Permission (`/admin/roles`) & Danh Mục (`/admin/catalogs`)

**Files:**
- Create: `frontend/src/services/rbac-service.ts`, `catalog-service.ts`
- Create: `frontend/src/app/admin/roles/page.tsx` (bảng vai trò + ma trận checkbox Permission theo từng module)
- Create: `frontend/src/app/admin/catalogs/page.tsx` (tabs chuyển nhanh Khoa / Lớp / Khóa / Học kỳ / Loại hoạt động, modal thêm/sửa, tìm kiếm & phân trang)

**Interfaces:**
- Consumes: `AdminShell` (Plan 1), `apiClient` (Plan 0), `/api/v1/roles`, `/api/v1/permissions`, `/api/v1/faculties|classes|cohorts|semesters|activity-categories`.

- [ ] **Step 1: Tạo `rbac-service.ts` và `catalog-service.ts` với TypeScript types đầy đủ**
- [ ] **Step 2: Xây dựng `/admin/roles/page.tsx` và `/admin/catalogs/page.tsx` dùng DTHU Kit, Responsive, không Gradient**
- [ ] **Step 3: Verify Frontend**
  Run: `cd frontend; pnpm lint; pnpm build` → Expected: PASS.
