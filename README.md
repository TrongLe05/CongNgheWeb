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
│   └── pull_request_template.md  # PR Template chuẩn (kèm bảng Trước/Sau)
├── AI/                           # Quy tắc (AI/Rule/) & kỹ năng (AI/Skills/) cho AI Agent
│   ├── Rule/rule.md              # Bộ quy tắc bắt buộc của dự án
│   └── Skills/                   # Các skill mở rộng khi cài đặt
├── backend/                      # .NET 10 Clean Architecture
│   ├── backend.slnx
│   ├── CongNgheWeb.Domain/       # Entities, Value Objects, Domain Events, Enums
│   ├── CongNgheWeb.Application/  # Use Cases, DTOs, Validators, Interfaces
│   ├── CongNgheWeb.Infrastructure/ # EF Core + Dapper, PostgreSQL, Identity, External Services
│   ├── CongNgheWeb.API/          # Controllers, Middlewares, JWT, OpenAPI / Scalar
│   ├── CongNgheWeb.UnitTest/     # Unit Tests (xUnit + Moq)
│   └── CongNgheWeb.IntegrationTest/ # Integration Tests
├── frontend/                     # Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS 4)
│   ├── public/                   # Static assets (images, icons, fonts)
│   └── src/
│       └── app/                  # App Router pages, layouts, route handlers
├── Docs/                         # Tài liệu hệ thống, tài liệu API, onboarding (tong_hop.md)
├── In_put/                       # Dữ liệu đầu vào người dùng gửi cho AI (file, hình ảnh, nguồn đầu vào)
├── Out_put/                      # Dữ liệu đầu ra AI gửi cho người dùng (báo cáo, file, hình ảnh)
├── Ke_hoach/                     # Kế hoạch, implementation plan, bản thiết kế hệ thống, tiến độ
├── scrips/                       # File tạm phát sinh trong quá trình làm việc (có thể xóa sau khi xong)
├── .editorconfig                 # Cấu hình chuẩn hóa format mã nguồn
├── .env.example                  # Template biến môi trường
├── .gitattributes                # Chuẩn hóa line-endings và xử lý binary
├── .gitignore                    # Bỏ qua các file sinh tự động, artifacts, secrets
├── .mcp.json                     # Cấu hình MCP Server (dthu-ui)
├── GEMINI.md                     # Điểm vào hướng dẫn cho AI Agent (tham chiếu AI/Rule/rule.md)
└── README.md                     # Tài liệu hướng dẫn dự án
```

### 1. Phía Backend: .NET 10 Clean Architecture
- **Domain (`CongNgheWeb.Domain`)**: Lớp độc lập hoàn toàn, chứa Domain Model, Business Rules lõi, Domain Events.
- **Application (`CongNgheWeb.Application`)**: Chứa Use Cases, DTOs, Validators, Interfaces (tuân thủ **SOLID**, Repository & Unit of Work).
- **Infrastructure (`CongNgheWeb.Infrastructure`)**: Truy cập **PostgreSQL** kết hợp **Entity Framework Core + Dapper**, Migrations, External Services.
- **API (`CongNgheWeb.API`)**: Điểm giao tiếp RESTful (plural nouns, HTTP Status Code chuẩn, Pagination/Filtering/Sorting, `ProblemDetails`), bảo mật **JWT + BCrypt + Dynamic RBAC**, logging **Serilog**, tài liệu API **OpenAPI / Scalar** (`/scalar/v1`).
- **Testing (`CongNgheWeb.UnitTest`, `CongNgheWeb.IntegrationTest`)**: Kiểm thử thực chất bằng **xUnit + Moq**.

### 2. Phía Frontend: Next.js
- **Next.js 16 (App Router)** + **React 19** + **TypeScript** + **Tailwind CSS 4** (quản lý gói bằng `pnpm`).
- **UI/UX**: Sử dụng bộ UI kit **DTHU Kit** qua MCP (`dthu-ui`), bắt buộc **Responsive** trên mọi thiết bị và **không sử dụng Gradient**.

### 3. Tài Liệu & Quy Tắc Dự Án (Cho Thành Viên & AI Agent)
- Xem tài liệu tổng hợp chi tiết (kiến trúc, ý nghĩa thư mục, danh sách Plugins/MCP cần cài như `superpowers`, `vercel`, `github`, `supabase`, `chrome-devtools`, `postman`...) tại [`Docs/tong_hop.md`](Docs/tong_hop.md).
- Xem bộ quy tắc làm việc bắt buộc tại [`AI/Rule/rule.md`](AI/Rule/rule.md).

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

# Chạy migrations cập nhật cơ sở dữ liệu (khi đã có Migrations)
dotnet ef database update --project CongNgheWeb.Infrastructure --startup-project CongNgheWeb.API

# Khởi chạy API
dotnet run --project CongNgheWeb.API
```
Giao diện tài liệu API (Scalar) ở môi trường Development: `/scalar/v1`.

### 3. Chạy Frontend (Next.js)
```bash
cd frontend

# Cài đặt dependencies
pnpm install

# Khởi chạy server development
pnpm dev
```
Ứng dụng Web sẽ chạy tại: `http://localhost:3000`.

### 4. Chạy với Docker (Mục tiêu môi trường chuẩn)
```bash
docker compose up
```
*(Chạy đồng thời dịch vụ **API + PostgreSQL** theo quy tắc dự án.)*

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
pnpm lint
pnpm test # nếu có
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
3. Chạy `dotnet test` và `pnpm lint` để đảm bảo không có lỗi.
4. Khi `push` và mở PR vào nhánh `develop`, điền đầy đủ các mục trong **Pull Request Template** (`.github/pull_request_template.md`) và sử dụng tính năng **Pull Request Artifacts** (bật trong *GitHub Feature Preview*) để đính kèm bằng chứng công việc (so sánh Trước/Sau giao diện, kết quả kiểm thử, báo cáo thay đổi).
5. Nhận review từ ít nhất 1 thành viên và đảm bảo CI pass trước khi merge.
