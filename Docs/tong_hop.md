# Tài Liệu Tổng Hợp Dự Án — CongNgheWeb

> **Đối tượng sử dụng:** Thành viên mới trong nhóm phát triển và các **AI Agent** (Antigravity, Gemini, Claude, Cursor, v.v.).  
> **Mục đích:** Cung cấp cái nhìn toàn diện về cấu trúc thư mục, kiến trúc kỹ thuật, quy tắc làm việc bắt buộc và danh sách Plugins/MCP cần thiết để bất kỳ thành viên hay AI Agent nào cũng có thể bắt nhịp ngay lập tức.

---

## 1. Tổng Quan Dự Án & Công Nghệ Cốt Lõi

**CongNgheWeb** là dự án ứng dụng Web Fullstack theo mô hình Monorepo, tách biệt rõ ràng giữa **Backend (.NET 10)** và **Frontend (Next.js)**.

| Thành phần | Công nghệ / Tiêu chuẩn áp dụng |
| :--- | :--- |
| **Backend (`backend/`)** | ASP.NET Core Web API (`.NET 10`), Clean Architecture, SOLID, Repository + Unit of Work |
| **Cơ sở dữ liệu & Lưu trữ** | **PostgreSQL trên Supabase** (kèm Postgres local trong Docker Compose cho dev/test) kết hợp Hybrid ORM: **Entity Framework Core** + **Dapper**; lưu trữ tệp tin trên **Supabase Storage** (1 bucket `ctxh-storage` chia thư mục `avatars/`, `covers/`, `evidences/`). |
| **Thiết kế API** | RESTful (endpoint danh từ số nhiều, HTTP Status Code chuẩn, Pagination/Filtering/Sorting, `ProblemDetails`), Tài liệu API: **Swagger / OpenAPI / Scalar** (`/scalar/v1`) |
| **Bảo mật & Phân quyền** | **JWT Authentication**, **BCrypt** (hash mật khẩu), **RBAC + Phân quyền động (Dynamic RBAC)** |
| **Logging & Kiểm thử BE** | **Serilog**, **xUnit + Moq** (viết test thực chất, kiểm tra edge cases, tránh "an toàn ảo") |
| **Frontend (`frontend/`)** | **Next.js 16** (App Router), **React 19**, **TypeScript 5**, **Tailwind CSS 4**, quản lý gói bằng **pnpm** |
| **UI/UX & Thiết kế FE** | Bắt buộc **Responsive** (desktop/tablet/mobile), dùng bộ UI kit **DTHU Kit** qua MCP (`dthu-ui`), **tuyệt đối không sử dụng Gradient** |
| **Container & Môi trường** | `Dockerfile` cho API + `docker-compose.yml` chạy đồng thời **API + PostgreSQL** (`docker compose up`) |
| **CI/CD** | **GitHub Actions** (`.github/workflows/ci.yml`) tự động build & test cho cả Backend và Frontend khi `push` hoặc tạo/cập nhật `PR` vào `main` / `develop` |

---

## 2. Cấu Trúc Thư Mục & Quy Ước Sử Dụng

```text
CongNgheWeb/
├── AI/                       # Quy tắc (AI/Rule/) và kỹ năng (AI/Skills/) cho AI Agent
│   ├── Rule/rule.md          # Bộ quy tắc bắt buộc của dự án
│   └── Skills/               # Các skill mở rộng sẽ được cài đặt thêm
├── backend/                  # Mã nguồn Backend (.NET 10 - Clean Architecture)
│   ├── backend.slnx
│   ├── CongNgheWeb.Domain/
│   ├── CongNgheWeb.Application/
│   ├── CongNgheWeb.Infrastructure/
│   ├── CongNgheWeb.API/
│   ├── CongNgheWeb.UnitTest/
│   └── CongNgheWeb.IntegrationTest/
├── frontend/                 # Mã nguồn Frontend (Next.js App Router + TypeScript)
│   ├── public/
│   ├── src/app/
│   ├── package.json
│   └── AGENTS.md             # Lưu ý riêng cho Next.js 16+
├── Docs/                     # Tài liệu hệ thống, tài liệu API, hướng dẫn onboarding (chứa file này)
├── In_put/                   # Dữ liệu đầu vào người dùng gửi cho AI (file, hình ảnh, yêu cầu, tài nguyên)
├── Out_put/                  # Dữ liệu đầu ra AI tạo gửi cho người dùng (báo cáo công việc, file, hình ảnh, kết quả)
├── Ke_hoach/                 # Kế hoạch triển khai, implementation plan, bản thiết kế hệ thống, theo dõi tiến độ
├── scrips/                   # File tạm phát sinh trong quá trình làm việc (có thể xóa sau khi hoàn thành)
├── .github/                  # GitHub Actions CI, PR template, Issue templates, CODEOWNERS
├── .mcp.json                 # Cấu hình MCP Server của dự án (dthu-ui)
├── .env.example              # Mẫu biến môi trường cho Backend, Frontend & Docker
├── GEMINI.md                 # Điểm vào hướng dẫn cho AI Agent (tham chiếu tới AI/Rule/rule.md)
└── README.md                 # Hướng dẫn chung của repository
```

### Luồng làm việc với các thư mục hỗ trợ (Dành cho Người dùng & AI)
1. **Đầu vào (`In_put/`):** Mọi tài liệu, ảnh chụp màn hình, file mẫu hoặc đề bài người dùng cung cấp cho AI được đặt tại đây.
2. **Lập kế hoạch & Thiết kế (`Ke_hoach/`):** Trước khi code tính năng lớn, kế hoạch thực hiện, kiến trúc DB/API và bảng tiến độ được lưu tại đây.
3. **Tài liệu chính thức (`Docs/`):** Lưu đặc tả hệ thống, tài liệu API, quyết định kiến trúc (ADR) và tài liệu hướng dẫn nhóm.
4. **File tạm (`scrips/`):** Các script chạy thử, dữ liệu nháp, file trung gian trong quá trình làm việc đặt tại đây và dọn dẹp sau khi xong việc.
5. **Đầu ra (`Out_put/`):** Báo cáo tổng kết công việc, file xuất, hình ảnh kết quả AI bàn giao cho người dùng.

---

## 3. Quy Tắc Bắt Buộc (Trích Yếu Từ `AI/Rule/rule.md`)

> Chi tiết đầy đủ luôn tham chiếu tại **`AI/Rule/rule.md`** (nguồn sự thật cao nhất cho quy tắc dự án).

### 3.1. Giao tiếp & Quyền hạn (Quan trọng nhất)
- **Không rõ thì phải hỏi lại:** Khi yêu cầu còn mơ hồ hoặc có nhiều cách hiểu, AI **bắt buộc phải hỏi lại** để làm rõ trước khi làm; không tự suy đoán hay tự quyết định thay.
- **Kiểm soát chặt chẽ `git commit`:**
  - **Tuyệt đối không tự ý `git commit`** nếu chưa có sự đồng ý rõ ràng từ người dùng.
  - Khi người dùng yêu cầu *"hãy commit hộ tôi"*, chỉ thực hiện **duy nhất 1 commit tại thời điểm đó** (không tự động commit cho các lần sửa sau).

### 3.2. Quy trình Git & Đóng góp
- **Chiến lược nhánh:** `main` (production), `develop` (tích hợp), `feat/<ten>`, `fix/<ten>`, `refactor/<pham-vi>`.
- **Merge:** Bắt buộc qua **Pull Request (PR)** và có **review**; CI phải pass.
- **Conventional Commits:** `<type>(<scope>): <mô tả ngắn>` (`feat`, `fix`, `docs`, `refactor`, `test`, `chore`).
- **Bằng chứng công việc với Pull Request Artifacts (GitHub Feature Preview):**
  - Khi `push` nhánh và tạo/cập nhật PR, sử dụng tính năng **Pull Request Artifacts** trên GitHub để đính kèm bằng chứng công việc gắn theo từng commit: so sánh **Trước / Sau (Before & After)** giao diện, ảnh chụp màn hình/video demo, kết quả kiểm thử hoặc báo cáo thay đổi (Markdown / HTML).
  - **Cách bật cho thành viên nhóm:** Trên GitHub.com → bấm **ảnh đại diện** (góc trên bên phải) → chọn **Feature preview** → tìm **Pull Request Artifacts** → bấm **Enable**.
  - **Cách áp dụng:** Đính kèm artifact qua CLI (`gh-pr-artifact`), GitHub Actions hoặc GitHub MCP Server, kết hợp điền đầy đủ bảng **Trước / Sau** trong `.github/pull_request_template.md`.

### 3.3. Quy tắc kỹ thuật đặc thù cần nhớ
- **Frontend:**
  - Dùng **DTHU Kit** qua MCP `dthu-ui` cho các thành phần giao diện.
  - **Không sử dụng Gradient** trong thiết kế UI.
  - Đảm bảo **Responsive** tốt trên cả màn hình máy tính và điện thoại.
  - Lưu ý `frontend/AGENTS.md`: Dự án dùng **Next.js 16**, cần kiểm tra tài liệu trong `frontend/node_modules/next/dist/docs/` khi dùng các API mới/có thay đổi.
- **Backend:**
  - Tuân thủ nghiêm Clean Architecture (Domain không phụ thuộc tầng ngoài), SOLID, Repository + Unit of Work.
  - Kết hợp **EF Core** (ghi/migration/entity tracking) và **Dapper** (truy vấn đọc phức tạp/hiệu năng cao) trên **PostgreSQL**.
  - Mọi lỗi API chuẩn hóa theo `ProblemDetails`.
  - Unit Test bằng **xUnit + Moq** phải kiểm chứng logic thật và các trường hợp biên.

---

## 4. Plugins, Skills & MCP Cần Thiết Cho Dự Án

Để các thành viên và AI Agent làm việc hiệu quả nhất trên stack **Next.js + .NET 10 + PostgreSQL**, cần cài đặt và bật các nhóm plugin/MCP sau:

### 4.1. MCP Server của dự án
| Tên | Vai trò trong dự án | Cấu hình |
| :--- | :--- | :--- |
| **`dthu-ui`** | Tra cứu component, blueprint, theme và mã nguồn của **DTHU Kit** để xây dựng giao diện FE đồng bộ | Đã khai báo sẵn trong `.mcp.json` (`https://dthu-kit.anhdev99.com/mcp`) |

### 4.2. Plugins cốt lõi cho quy trình & hạ tầng
| Plugin | Mục đích & Lợi ích cho dự án |
| :--- | :--- |
| **`superpowers`** | Chuẩn hóa quy trình làm việc của AI Agent: lên ý tưởng (`brainstorming`), viết và thực thi kế hoạch (`writing-plans`, `executing-plans`), phát triển hướng kiểm thử (`test-driven-development`), gỡ lỗi có hệ thống (`systematic-debugging`), kiểm chứng trước khi báo hoàn thành (`verification-before-completion`), review code và làm việc trên `git worktree`. |
| **`vercel`** (`vercel-plugin`) | Tối ưu ứng dụng **Next.js / React**: áp dụng 70 quy tắc hiệu năng (`react-best-practices`), quản lý biến môi trường (`env-vars`), cấu hình deploy/CI-CD (`deployments-cicd`), caching (`cdn-caching`), xác thực (`auth`) và kiểm chứng luồng end-to-end (`verification`). |
| **`github`** | Tương tác trực tiếp với GitHub: tạo/review Pull Request, quản lý Issues, kiểm tra trạng thái và log của GitHub Actions CI/CD. |
| **`supabase`** | **Bắt buộc sử dụng trong dự án:** Quản trị cơ sở dữ liệu **PostgreSQL trên Supabase** và **Supabase Storage** (1 bucket `ctxh-storage` chia thư mục `avatars/`, `covers/`, `evidences/`): xem bảng/schema, chạy migration, thực thi SQL kiểm tra dữ liệu, tối ưu truy vấn Postgres (`supabase-postgres-best-practices`), kiểm tra advisors bảo mật & hiệu năng. |

### 4.3. Plugins cần thiết cho phát triển & kiểm thử Web
| Plugin / Skill | Mục đích & Lợi ích cho dự án |
| :--- | :--- |
| **`chrome-devtools`** (`chrome-devtools-plugin`) | Gỡ lỗi và kiểm tra thực tế trên trình duyệt Chrome: soi DOM/CSS & responsive, theo dõi Network/API requests, đọc Console error, debug cookie/JWT/401/403 (`cookie-debugging`), kiểm tra khả năng tiếp cận (`a11y-debugging`), tối ưu tốc độ tải trang LCP (`debug-optimize-lcp`) và dò rò rỉ bộ nhớ (`memory-leak-debugging`). |
| **`postman`** | Hỗ trợ phát triển và kiểm thử Backend RESTful API: gửi request thật (`api-testing`), tạo và quản lý Collection/Environment, xuất tài liệu API (`api-documentation`), tạo Mock Server cho FE làm song song khi BE chưa xong (`api-mocking`), kiểm thử tải (`performance-testing`) và tích hợp kiểm thử hợp đồng API vào CI (`ci-integration`). |
| **`frontend-design` / `ui-ux-pro-max`** | Hỗ trợ thiết kế bố cục, typography, hệ thống màu sắc, trải nghiệm người dùng (UX) và responsive cho các trang web *(lưu ý luôn kết hợp với **DTHU Kit** và tuân thủ quy tắc **không dùng Gradient**)*. |
| **`shadcn`** *(tùy chọn bổ trợ)* | Tra cứu/cài đặt thêm các primitive component nếu có thành phần mà DTHU Kit chưa phủ hết. |
| **`graphify`** *(khuyến nghị)* | Lập đồ thị tri thức mã nguồn giúp AI Agent tra cứu nhanh quan hệ giữa các class/hàm/file và đánh giá phạm vi ảnh hưởng (blast radius) trước khi sửa code. |

---

## 5. Hướng Dẫn Khởi Chạy Nhanh (Quick Start)

### Yêu cầu môi trường
- **.NET 10 SDK**
- **Node.js `>= 20.x`** & **pnpm** (`pnpm@12.x`)
- **Docker & Docker Desktop** (để chạy PostgreSQL và triển khai `docker compose up`)

### Các bước thiết lập ban đầu
1. **Tạo file biến môi trường:**
   ```bash
   cp .env.example .env
   ```
   Cập nhật thông tin kết nối PostgreSQL, `JwtSettings__Secret` và `NEXT_PUBLIC_API_URL` trong `.env`.

2. **Chạy Backend (.NET 10):**
   ```bash
   cd backend
   dotnet restore
   dotnet run --project CongNgheWeb.API
   ```
   - Xem tài liệu API Scalar tại: `https://localhost:<port>/scalar/v1` (môi trường Development).
   - Chạy kiểm thử: `dotnet test`

3. **Chạy Frontend (Next.js):**
   ```bash
   cd frontend
   pnpm install
   pnpm dev
   ```
   - Ứng dụng chạy tại: `http://localhost:3000`
   - Kiểm tra lint: `pnpm lint`

---

## 6. Checklist Dành Cho AI Agent Khi Bắt Đầu Phiên Làm Việc Mới

1. Đọc **`GEMINI.md`** và **`AI/Rule/rule.md`** để nắm toàn bộ quy tắc bắt buộc.
2. Đọc **`Docs/tong_hop.md`** (tài liệu này) và các tài liệu liên quan trong **`Docs/`**.
3. Kiểm tra **`Ke_hoach/`** để biết tiến độ hiện tại và các bản thiết kế đã chốt.
4. Kiểm tra **`In_put/`** nếu người dùng nhắc tới file/hình ảnh đầu vào.
5. Kiểm tra kết nối MCP **`dthu-ui`** trước khi làm giao diện Frontend; đọc **`frontend/AGENTS.md`** trước khi sửa code Next.js.
6. Nếu có bất kỳ điểm nào chưa rõ trong yêu cầu, **hỏi lại người dùng trước khi thực hiện** và **không bao giờ tự ý `git commit`**.
