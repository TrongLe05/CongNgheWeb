# 🌐 CongNgheWeb - Fullstack Solution

Dự án phát triển ứng dụng Web hiện đại áp dụng kiến trúc **Clean Architecture** ở phía Backend (.NET 10) và **Next.js (App Router)** ở phía Frontend.

---

## 🏗️ Kiến Trúc Hệ Thống (Architecture Overview)

Dự án được tổ chức theo mô hình Monorepo rõ ràng giữa Frontend và Backend:

```text
CongNgheWeb/
├── .github/                      # CI/CD Workflows & GitHub Templates
│   ├── ISSUE_TEMPLATE/           # Bug report & Feature request templates
│   ├── workflows/ci.yml          # GitHub Actions CI Workflow
│   ├── CODEOWNERS                # Phân quyền review mã nguồn
│   └── pull_request_template.md  # PR Template chuẩn
├── backend/                      # .NET 10 Clean Architecture
│   ├── src/
│   │   ├── Domain/               # Entities, Value Objects, Domain Events, Enums
│   │   ├── Application/          # CQRS (MediatR), Use Cases, DTOs, Validators, Interfaces
│   │   ├── Infrastructure/       # EF Core, Database Migrations, Identity, External APIs
│   │   └── WebApi/               # Controllers / Minimal APIs, Middlewares, Swagger OpenAPI
│   └── tests/
│       ├── Domain.UnitTests/
│       ├── Application.UnitTests/
│       └── WebApi.IntegrationTests/
├── frontend/                     # Next.js (App Router, TypeScript, Tailwind CSS)
│   ├── public/                   # Static assets (images, icons, fonts)
│   └── src/
│       ├── app/                  # App Router pages, layouts, route handlers
│       ├── components/           # UI Components (atoms, molecules, shared UI)
│       ├── hooks/                # Custom React Hooks
│       ├── lib/                  # Utilities, API client (Axios/Fetch), helpers
│       ├── services/             # API services & query hooks
│       └── types/                # TypeScript Interfaces & Types
├── .editorconfig                 # Cấu hình chuẩn hóa format mã nguồn
├── .env.example                  # Template biến môi trường
├── .gitattributes                # Chuẩn hóa line-endings và xử lý binary
├── .gitignore                    # Bỏ qua các file sinh tự động, artifacts, secrets
└── README.md                     # Tài liệu hướng dẫn dự án
```

### 1. Phía Backend: .NET 10 Clean Architecture
- **Domain**: Lớp độc lập hoàn toàn, chứa Domain Model, Business Rules lõi, Domain Events.
- **Application**: Chứa Use Cases của ứng dụng, triển khai mô hình CQRS (MediatR), FluentValidation, AutoMapper/Mapster.
- **Infrastructure**: Triển khai các interface từ Application/Domain (Database Access với EF Core, Mail Service, Caching Redis, Cloud Storage).
- **WebApi**: Điểm giao tiếp (Entry Point) xử lý HTTP Requests, Authentication (JWT), Global Exception Handling, CORS.

### 2. Phía Frontend: Next.js
- **Next.js (App Router)** với React Server Components (RSC) tối ưu hóa SEO và hiệu năng tải trang.
- **TypeScript** đảm bảo an toàn kiểu dữ liệu.
- **Tailwind CSS & Shadcn/UI** xây dựng giao diện hiện đại, dễ tái sử dụng.
- **TanStack Query (React Query)** / SWR quản lý server state, caching và revalidation.

---

## ⚙️ Yêu Cầu Môi Trường (Prerequisites)

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js](https://nodejs.org/) (phiên bản `>= 20.x` LTS)
- Package Manager: `npm`, `pnpm` hoặc `yarn`
- [Docker & Docker Desktop](https://www.docker.com/) (nếu chạy cơ sở dữ liệu qua container)
- CSDL: PostgreSQL hoặc Microsoft SQL Server

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Môi Trường Dev

### 1. Khởi tạo biến môi trường
Tạo file `.env` hoặc cấu hình tương ứng từ template:
```bash
# Copy file môi trường ở thư mục gốc
cp .env.example .env
```

### 2. Chạy Backend (.NET 10)
```bash
cd backend

# Khôi phục dependencies
dotnet restore

# Chạy migrations cập nhật cơ sở dữ liệu (từ thư mục WebApi hoặc chỉ định project)
dotnet ef database update --project src/Infrastructure --startup-project src/WebApi

# Khởi chạy API
dotnet run --project src/WebApi
```
API Swagger mặc định chạy tại: `https://localhost:5001/swagger` hoặc `http://localhost:5000/swagger`.

### 3. Chạy Frontend (Next.js)
```bash
cd frontend

# Cài đặt dependencies
npm install

# Khởi chạy server development
npm run dev
```
Ứng dụng Web sẽ chạy tại: `http://localhost:3000`.

---

## 🧪 Kiểm Thử (Testing)

### Backend Tests
```bash
cd backend
dotnet test
```

### Frontend Tests & Lint
```bash
cd frontend
npm run lint
npm run test # nếu có
```

---

## 🤝 Quy Ước Đóng Góp (Contribution Guidelines)

### 1. Chiến lược phân nhánh (Branching Strategy)
- `main`: Nhánh production, luôn ở trạng thái ổn định nhất.
- `develop`: Nhánh tích hợp tính năng cho các bản phát hành.
- `feat/<feature-name>`: Nhánh phát triển tính năng mới.
- `fix/<bug-name>`: Nhánh sửa lỗi.
- `refactor/<scope>`: Nhánh tái cấu trúc code.

### 2. Chuẩn viết Git Commit (Conventional Commits)
Format chuẩn: `<type>(<scope>): <mô tả ngắn>`
- `feat`: Tính năng mới (ví dụ: `feat(auth): implement refresh token rotation`)
- `fix`: Sửa lỗi (ví dụ: `fix(api): fix null reference in user repository`)
- `docs`: Sửa tài liệu (ví dụ: `docs: update API endpoints guide`)
- `refactor`: Tái cấu trúc không làm thay đổi logic (ví dụ: `refactor(domain): extract value object for money`)
- `test`: Bổ sung hoặc sửa test (ví dụ: `test(application): add unit tests for create order handler`)
- `chore`: Các việc vặt về tooling, dependencies (ví dụ: `chore: update dependencies`)

### 3. Quy trình gửi Pull Request (PR)
1. Tạo branch mới từ `develop`.
2. Viết code và viết unit test tương ứng.
3. Chạy `dotnet test` và `npm run lint` để đảm bảo không có lỗi.
4. Mở PR vào nhánh `develop`, điền đầy đủ các mục trong **Pull Request Template**.
5. Nhận review từ ít nhất 1 thành viên trước khi merge.
