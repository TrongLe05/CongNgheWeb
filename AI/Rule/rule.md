# Quy Tắc Dự Án (Project Rules)

> Tài liệu này tổng hợp các quy tắc bắt buộc mà AI phải tuân thủ trong suốt quá trình thực hiện dự án. Nội dung sẽ tiếp tục được bổ sung khi có yêu cầu mới.

---

## 1. Nguyên Tắc Giao Tiếp & Quyền Hạn (Quan Trọng Nhất)

1. **Không rõ thì phải hỏi lại:**
   - Khi yêu cầu chưa rõ ràng, còn mơ hồ hoặc có nhiều cách hiểu, **bắt buộc phải hỏi lại người dùng** để làm rõ trước khi thực hiện. Không tự ý suy đoán hoặc tự quyết định thay.
2. **Kiểm soát chặt chẽ thao tác Git Commit:**
   - **Tuyệt đối không tự ý `git commit`** khi chưa có sự cho phép rõ ràng của người dùng.
   - Khi người dùng yêu cầu *"hãy commit hộ tôi"*, chỉ thực hiện **duy nhất 1 commit tại thời điểm đó**; không hiểu ngầm là được phép tự động commit cho các thay đổi về sau.

---

## 2. Quy Trình Git, GitHub & CI/CD

- **Branching & Merge:** Làm việc trên các `feature branch` riêng biệt; merge code thông qua **Pull Request (PR)** và phải có **review**.
- **CI/CD (GitHub Actions):** Tự động chạy **build** và **test** mỗi khi có sự kiện `push` hoặc tạo/cập nhật `PR`.
- **Pull Request Artifacts (GitHub Feature Preview):** Khi `push` và tạo/cập nhật PR, sử dụng tính năng **Pull Request Artifacts** (bật trong *GitHub Feature Preview*) để đính kèm bằng chứng công việc (so sánh Trước/Sau giao diện, kết quả kiểm thử, báo cáo thay đổi), kết hợp điền đầy đủ `.github/pull_request_template.md`.

---

## 3. Quy Tắc Frontend (FE)

- **Công nghệ cốt lõi:** Next.JS.
- **Responsive:** Giao diện bắt buộc phải đáp ứng tốt (responsive) trên các kích thước màn hình và điện thoại.
- **UI/UX Kit:** Sử dụng bộ UI kit của [DTHU Kit](https://dthu-kit.anhdev99.com) thông qua kết nối MCP (`dthu-ui`).
- **Quy tắc thị giác:** **Không sử dụng Gradient** trong thiết kế giao diện.
- **Mở rộng:** Các skill và bộ giao diện khác sẽ được bổ sung sau.

---

## 4. Quy Tắc Backend (BE)

### 4.1. Kiến Trúc, Nguyên Lý & Design Patterns
- **Framework:** ASP.NET Core Web API.
- **Kiến trúc:** Clean Architecture.
- **Nguyên lý:** Tuân thủ **SOLID**.
- **Design Patterns:** Repository, Unit of Work, và các pattern phù hợp khác.

### 4.2. Cơ Sở Dữ Liệu & Truy Cập Dữ Liệu
- **Database:** PostgreSQL.
- **ORM (Hybrid):** Kết hợp **Entity Framework Core** + **Dapper**.

### 4.3. Thiết Kế RESTful API
- Tuân thủ đúng chuẩn RESTful:
  - Endpoint dùng **danh từ số nhiều** (plural nouns).
  - Trả về **HTTP Status Code** hợp lý cho từng ngữ cảnh.
  - Hỗ trợ **Pagination, Filtering, Sorting** cho các endpoint danh sách.
  - Chuẩn hóa phản hồi lỗi bằng **ProblemDetails**.
  - Tài liệu API: **Swagger / OpenAPI / Scalar**.

### 4.4. Bảo Mật, Xác Thực & Phân Quyền
- **Authentication:** JWT Authentication.
- **Password Hashing:** BCrypt.
- **Authorization:** RBAC kết hợp Phân quyền động (Dynamic RBAC)

### 4.5. Logging & Kiểm Thử (Unit Testing)
- **Logging:** Sử dụng **Serilog**.
- **Unit Testing:** Sử dụng **xUnit + Moq**.
  - Viết test thực chất, kiểm chứng đúng logic và các trường hợp biên; **tránh "an toàn ảo"** (không để xảy ra tình trạng test pass/xanh nhưng code thực tế vẫn lỗi).

---

## 5. Quy Tắc Docker & Môi Trường Chạy

- Có `Dockerfile` cho phần API.
- Có `docker-compose.yml` cấu hình chạy đồng thời **API + PostgreSQL**.
- Hệ thống phải khởi chạy được qua lệnh `docker compose up`.

---

## 6. Quy Ước Cấu Trúc Thư Mục Dự Án

- `AI/`: Chứa các quy tắc (`AI/Rule/`) và kỹ năng (`AI/Skills/`) dành cho AI khi cài đặt.
- `backend/`: Mã nguồn Backend (ASP.NET Core Web API - Clean Architecture).
- `frontend/`: Mã nguồn Frontend (Next.js).
- `Docs/`: Chứa các tài liệu hệ thống, tài liệu API và các tài liệu liên quan.
- `In_put/`: Chứa dữ liệu đầu vào người dùng gửi cho AI (file, hình ảnh, các nguồn đầu vào).
- `Out_put/`: Chứa dữ liệu đầu ra AI gửi cho người dùng (file, hình ảnh, các nguồn đầu ra, báo cáo công việc).
- `Ke_hoach/`: Chứa các kế hoạch, plan, bản thiết kế hệ thống và theo dõi tiến độ.
- `scrips/`: Chứa các file tạm sinh ra trong quá trình làm việc, có thể xóa khi hoàn thành công việc.
