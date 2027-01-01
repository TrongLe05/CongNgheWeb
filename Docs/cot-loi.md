# Tài Liệu Cốt Lõi Dự Án — Quản Lý Hoạt Động Công Tác Xã Hội

> **Trạng thái:** 🟢 Đã chốt yêu cầu cốt lõi (Core Specification)  
> **Mục đích:** Là nguồn sự thật duy nhất (Single Source of Truth) về nghiệp vụ, vai trò, chức năng, quy tắc và phạm vi của hệ thống **Quản lý hoạt động công tác xã hội** để **thành viên nhóm** và **các AI Agent** hiểu chính xác 100%, **không suy đoán hoặc tự ý thêm tính năng ngoài yêu cầu**.

---

## 1. Thông Tin Chung Về Đề Tài

- **Tên hệ thống:** **Quản lý hoạt động công tác xã hội**
- **Mục tiêu:** Số hóa toàn bộ quy trình quản lý hoạt động công tác xã hội (CTXH) truyền thống, thay thế giấy tờ từ khâu tạo hoạt động, đăng ký, điểm danh đến tổng hợp ngày CTXH cho sinh viên.
- **Đối tượng sử dụng:** Sinh viên, Cán bộ phụ trách (thuộc Khoa), Ban tổ chức (thuộc Khoa / cấp Trường / đơn vị bên ngoài), và Quản trị viên (Admin).
- **Quy định nghiệp vụ nền tảng:**
  - **Mục tiêu tốt nghiệp:** Sinh viên cần tích lũy tối thiểu **8 ngày CTXH**.
  - **Quy đổi ngày CTXH:** Chuẩn tham chiếu là **4 giờ = 0.5 ngày CTXH** (đa số hoạt động thường là `0.5` ngày). Với các hoạt động quy mô lớn hoặc kéo dài nhiều ngày, Ban tổ chức / Cán bộ có thể tùy chỉnh số ngày CTXH được cộng (lưu kiểu số thập phân `decimal`).

---

## 2. Vai Trò Người Dùng & Phân Quyền (Dynamic RBAC)

Hệ thống xây dựng theo mô hình **RBAC kết hợp Phân quyền động (Dynamic RBAC)**, phân tách phạm vi quản lý theo **Khoa / Đơn vị** trong trường.

| Vai trò mặc định | Phạm vi / Đơn vị | Quyền hạn cốt lõi |
| :--- | :--- | :--- |
| **Sinh viên (Student)** | Cá nhân | Đăng nhập, đổi mật khẩu, xem & cập nhật thông tin cá nhân cho phép, xem hoạt động, đăng ký/hủy tham gia, điểm danh GPS, gửi khiếu nại minh chứng, xem hồ sơ & lịch sử ngày CTXH, nhận thông báo trong app. |
| **Cán bộ (Staff)** | Thuộc từng **Khoa** cụ thể | Quản lý hoạt động thuộc Khoa mình: tạo hoạt động *(cần Admin hoặc Ban tổ chức duyệt trước khi công khai)*, xem/quản lý danh sách đăng ký (loại SV kèm lý do), duyệt yêu cầu hủy sau hạn, kích hoạt & xử lý điểm danh/khiếu nại, thống kê báo cáo thuộc Khoa. |
| **Ban tổ chức (Organizer)** | Có thể thuộc **Khoa**, cấp **Trường** (Đoàn trường / Phòng CTSV) hoặc **đơn vị bên ngoài** phối hợp | Tạo hoạt động **không cần duyệt**, duyệt hoạt động do Cán bộ tạo (trong phạm vi quản lý), quản lý danh sách đăng ký & whitelist, kích hoạt & xử lý điểm danh/khiếu nại, thống kê báo cáo. |
| **Quản trị viên (Admin)** | **Toàn trường** | Toàn quyền hệ thống: quản lý tài khoản (tạo lẻ, import Excel/CSV, khóa/mở khóa, xóa mềm), quản lý Vai trò & Phân quyền động (Dynamic RBAC), quản lý danh mục (Khoa, Lớp, Khóa học, Học kỳ/Năm học, Loại hoạt động), duyệt/can thiệp hoạt động, thống kê báo cáo toàn trường, xem Audit Log. |

- **Quy tắc phân phạm vi theo Khoa:** Một trường gồm nhiều Khoa; mỗi Khoa có Cán bộ và Ban tổ chức riêng. Cán bộ / Ban tổ chức thuộc Khoa A chỉ được quản lý (tạo, sửa, điểm danh, thống kê) hoạt động của Khoa A; Ban tổ chức cấp Trường và Admin quản lý ở phạm vi toàn trường.

---

## 3. Yêu Cầu Chức Năng Chi Tiết (Functional Requirements)

### 3.1. Xác Thực & Quản Lý Tài Khoản (Authentication & Account)
- **Không có trang tự đăng ký (Bỏ hẳn Self-Register):** Tài khoản được hệ thống/Admin cấp sẵn cho sinh viên và các vai trò khác.
- **Cấp tài khoản lẻ & hàng loạt:**
  - Tạo lẻ từng tài khoản (Sinh viên, Cán bộ, Ban tổ chức, Admin).
  - Cấp tài khoản hàng loạt theo từng lớp từ file **Excel / CSV**.
  - **Quy tắc mật khẩu mặc định khi cấp tài khoản:** Hỗ trợ 2 tùy chọn:
    1. Theo mẫu `<MSSV>@<MãKhoa>` (ví dụ: `00234xxxxx@Cnkt` — có đủ chữ hoa, chữ thường, số, ký tự đặc biệt `@`).
    2. Tự sinh mật khẩu ngẫu nhiên đủ mạnh.
  - **Bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên** đối với tài khoản mới được cấp.
- **Đăng nhập (Login):**
  - Hỗ trợ đăng nhập bằng **Email** hoặc **MSSV**.
  - Xác thực bằng **JWT (Access Token + Refresh Token)**.
- **Quên mật khẩu & Reset bằng OTP:**
  - Gửi mã **OTP qua Email** (Email chỉ dùng duy nhất cho chức năng này).
  - OTP có hiệu lực trong **5 phút**.
  - Giới hạn tần suất (**Rate Limit**): tối đa **5 lần / 1 phút**.
- **Đổi mật khẩu & Đăng xuất:**
  - Yêu cầu nhập đúng mật khẩu cũ.
  - Bắt buộc kiểm tra độ mạnh mật khẩu (gồm chữ hoa, chữ thường, chữ số, ký tự đặc biệt).
- **Quản lý & Chỉnh sửa tài khoản (Admin):** Admin có quyền **chỉnh sửa đầy đủ thông tin tài khoản** (bao gồm cả các trường định danh bị khóa với sinh viên như MSSV, Họ tên, Email, Khoa, Lớp, Khóa học, Vai trò...), **khóa / mở khóa**, **reset mật khẩu** và **xóa mềm (Soft Delete)** tài khoản.

---

### 3.2. Hồ Sơ Người Dùng (User Profile)
- **Thông tin cá nhân:**
  - **Sinh viên được tự sửa:** Avatar (`avt`), Địa chỉ, Số điện thoại (`SĐT`), Mật khẩu.
  - **Chỉ Admin được sửa (khóa với SV):** MSSV, Khoa, Lớp, Khóa học.
- **Điểm vào Trang Quản trị:** Với các vai trò có quyền quản trị (Admin / Ban tổ chức / Cán bộ), có mục điều hướng vào **Trang quản trị** ngay trong phần Hồ sơ.
- **Tổng quan tiến độ ngày CTXH:**
  - Hiển thị tổng số ngày CTXH đã tích lũy trên mục tiêu (**ví dụ: `4.5 / 8.0 ngày`**) cùng trạng thái **Hoàn thành / Chưa hoàn thành**.
- **Lịch sử tham gia hoạt động (Phong cách lịch sử trận đấu như Valorant):**
  - Hiển thị trực quan danh sách hoạt động theo trạng thái: đã hoàn thành (kèm số ngày CTXH được cộng), đã đăng ký / sắp diễn ra, đã hủy, hoặc vắng mặt.
  - Các hoạt động **bắt buộc** hoặc **đã đăng ký nhưng không tham gia** được làm nổi bật **màu đỏ** (tương tự trận thua trong lịch sử game FPS) kèm cảnh báo.

---

### 3.3. Quản Lý Hoạt Động Công Tác Xã Hội (Activities)
- **Thông tin hoạt động:**
  - Tên hoạt động, mô tả chi tiết, ảnh bìa, đơn vị tổ chức, học kỳ/năm học, loại hoạt động.
  - Thời gian bắt đầu & kết thúc, thời gian mở & đóng đăng ký.
  - Số lượng sinh viên tối đa, số ngày CTXH được cộng (`decimal`).
  - Đối tượng áp dụng (toàn trường hoặc theo Khoa / Lớp / Khóa học).
  - Cờ phân loại: **Hoạt động bắt buộc** hoặc **Không bắt buộc**.
  - **Địa điểm & Bản đồ điểm danh:** Tích hợp **Google Maps** (tùy chỉnh style **lọc/ẩn bớt các biểu tượng POI không cần thiết** như nhà hàng, quán ăn, cửa hàng...) để chọn tọa độ vị trí và thiết lập **phạm vi (bán kính) điểm danh hợp lệ**.
- **Quy trình duyệt hoạt động:**
  - **Cán bộ** tạo → trạng thái `Chờ duyệt (Pending)`, cần **Admin hoặc Ban tổ chức** duyệt.
  - **Ban tổ chức / Admin** tạo → không cần duyệt.
- **Vòng đời trạng thái hoạt động:**
  - `Nháp (Draft)` → `Chờ duyệt (Pending)` *(có thể bị `Từ chối (Rejected)` rồi sửa và gửi duyệt lại)* → `Sắp mở đăng ký (Upcoming)` → `Đang mở đăng ký (RegistrationOpen)` → `Đóng đăng ký (RegistrationClosed)` → `Đang diễn ra (InProgress)` → `Đã kết thúc (Ended)` *(hoặc `Đã hủy (Cancelled)` khi chưa kết thúc)*.
- **Lưu trữ & Xem lại hoạt động đã kết thúc:**
  - **Chặn xóa hoàn toàn** (không xóa cứng, không xóa mềm) đối với hoạt động đã kết thúc & đã cộng ngày CTXH.
  - Sau một khoảng thời gian cấu hình, hoạt động đã kết thúc sẽ **tự động ẩn khỏi danh sách chính** (chuyển sang mục Lưu trữ / Lịch sử), nhưng vẫn luôn có nơi để sinh viên và quản trị viên **xem lại**.
- **Tra cứu danh sách:** Hỗ trợ đầy đủ tìm kiếm, lọc (trạng thái, thời gian, đơn vị, số ngày CTXH, bắt buộc/không bắt buộc), sắp xếp và phân trang.

---

### 3.4. Đăng Ký Tham Gia, Whitelist & Waitlist (Registration)
- **Hoạt động Bắt buộc:**
  - Hệ thống **tự động gán toàn bộ sinh viên thuộc đối tượng áp dụng** vào danh sách tham gia (sinh viên không cần tự bấm đăng ký).
  - Nếu trùng khung giờ với một hoạt động **không bắt buộc** mà sinh viên đã đăng ký trước đó → hệ thống **tự động hủy** đăng ký hoạt động không bắt buộc (kèm thông báo trong app) để ưu tiên hoạt động bắt buộc.
  - Sinh viên được gửi **đơn xin phép hủy/vắng kèm lý do + minh chứng** trong khoảng thời gian từ trước hoạt động đến tối đa **24 giờ sau khi hoạt động kết thúc (`end_time + 24h`)**; khi được duyệt sẽ chuyển trạng thái `EXCUSED` (không bị đánh đỏ/cảnh báo).
- **Hoạt động Không bắt buộc:**
  - Đăng ký tự động vào danh sách (không cần duyệt từng người) khi thỏa điều kiện: đang trong thời gian mở đăng ký, đúng đối tượng áp dụng, chưa đăng ký trước đó, còn slot trống (**Concurrency Safety** chống vượt số lượng tối đa).
  - **Chặn trùng lịch:** Không cho phép 1 sinh viên đăng ký 2 hoạt động trùng khung giờ.
- **Whitelist & Ưu tiên đăng ký:**
  - Hỗ trợ **mở đăng ký trước cho danh sách ưu tiên (Whitelist)** — ví dụ: ưu tiên theo Khóa học (Khóa 23 đăng ký trước, sau đó mới mở cho Khóa 24, 25) hoặc đối tượng ưu tiên (cán bộ Đoàn, Khoa).
  - Hỗ trợ tùy chọn tạo **suất riêng (không tính vào giới hạn số lượng tham gia chung)** dành cho cán bộ Đoàn, Khoa, Giảng viên hỗ trợ (có thể đặt giới hạn suất riêng tùy chọn).
- **Danh sách chờ (Waitlist):** Hỗ trợ danh sách chờ FIFO khi hoạt động đã đủ slot (tự động đôn lên khi có người hủy trong thời gian còn mở đăng ký).
- **Hủy đăng ký:**
  - Trong thời gian còn mở đăng ký: sinh viên được **tự do hủy**.
  - Sau khi đã đóng đăng ký: **không cho tự hủy**; nếu muốn hủy phải gửi yêu cầu kèm lý do chính đáng và cần **Cán bộ / Ban tổ chức / Admin duyệt**.
- **Quản lý danh sách đăng ký (BTC/Cán bộ/Admin):** Xem danh sách, tìm kiếm, **loại sinh viên khỏi danh sách kèm lý do** trong trường hợp đặc biệt (gửi thông báo + ghi Audit Log), duyệt đơn xin hủy/xin phép, và xuất danh sách ra **Excel**.

---

### 3.5. Điểm Danh Thông Minh & Ghi Nhận Ngày CTXH (Attendance & Credits)
- **Cơ chế điểm danh chính — 1 Phiên Điểm Danh Chính Real-time + Kiểm Tra GPS Thông Minh:**
  - **Không dùng đợt kiểm tra GPS giữa giờ** và **không dùng Check-in/Check-out 2 lần** (để tránh bất tiện cho các hoạt động tình nguyện, tiếp sức mùa thi không tiện sử dụng điện thoại nhiều lần).
  - Giao diện hiển thị **1 nút Điểm danh** khi tới giờ (hoặc khi Cán bộ / BTC / Admin kích hoạt trực tiếp qua **SignalR**).
  - **Thuật toán phát hiện điểm danh bất thường:** Hệ thống kiểm tra đồng thời:
    1. Vị trí GPS có nằm trong **phạm vi bán kính hợp lệ** đã chọn trên Google Maps hay không.
    2. **So sánh cụm người tham gia (GPS Clustering / Outlier Detection):** So sánh tọa độ của từng sinh viên với cụm vị trí tập trung của số đông người tham gia (tâm cụm median; lệch xa bất thường **> 100m** so với cụm → đánh dấu **Bất thường chờ xử lý**).
- **Các hình thức điểm danh dự phòng:**
  - **Điểm danh thủ công** (tick danh sách bởi BTC/Admin) và **QR Code tĩnh theo phiên** (bỏ qua GPS khi thiết bị SV lỗi GPS).
  - **Điểm danh tự động chờ duyệt (`AUTO_FALLBACK`):** Nếu đến giờ kết thúc hoạt động mà BTC quên mở phiên điểm danh (và chưa điểm danh thủ công), hệ thống tự động tạo phiên `AUTO_FALLBACK` ghi nhận danh sách đăng ký ở trạng thái **chờ duyệt** (chưa cộng ngày CTXH), nhắc BTC/Admin vào kiểm tra và bấm duyệt chốt.
- **Quy tắc cộng ngày CTXH:**
  - **Thời điểm cộng:** Tự động cộng ngày CTXH vào hồ sơ **sau khi hoạt động kết thúc** đối với tất cả trường hợp điểm danh hợp lệ (`VALID`).
  - Các trường hợp **bất thường** hoặc **`AUTO_FALLBACK`** được giữ lại chờ Cán bộ/BTC/Admin xác minh, chỉ cộng ngày sau khi được duyệt.
- **Khiếu nại / Điều chỉnh điểm danh:** Sinh viên bị đánh bất thường hoặc có tham gia nhưng quên bấm điểm danh có thể gửi yêu cầu khiếu nại kèm **hình ảnh / bằng chứng liên quan** để Cán bộ/BTC/Admin đối chiếu và duyệt bổ sung.
- **Xử lý vắng mặt:** Chỉ đánh vắng (`ABSENT`) đối với sinh viên không có điểm danh và không có đơn `EXCUSED`; gắn **cảnh báo (hiển thị đỏ)** và ghi nhận cảnh báo **trừ điểm rèn luyện** (tự động thu hồi cảnh báo nếu đơn xin phép hoặc khiếu nại được duyệt).

---

### 3.6. Trang Quản Trị (Admin / Organizer / Staff Panel)
- Truy cập thông qua mục điều hướng trong trang **Hồ sơ** (hiển thị các module theo quyền Dynamic RBAC của từng tài khoản).
- **Dashboard tổng quan:** Thống kê số lượng sinh viên, số hoạt động theo tháng/học kỳ, tỷ lệ tham gia, tỷ lệ sinh viên đủ / chưa đủ 8 ngày CTXH.
- **Quản lý Người dùng & Tài khoản:** Thêm lẻ, import Excel/CSV hàng loạt, sửa, khóa/mở khóa, xóa mềm, reset mật khẩu, gán vai trò.
- **Quản lý Vai trò & Phân quyền động (Dynamic RBAC):** Tạo/sửa Role, gán/thu hồi Permission chi tiết theo từng module và hành động.
- **Quản lý Danh mục hệ thống:** Khoa, Lớp, Khóa học, Học kỳ / Năm học, Loại hoạt động.
- **Quản lý & Duyệt hoạt động:** Xem danh sách, duyệt/từ chối hoạt động do Cán bộ tạo, xem hoạt động đã lưu trữ.
- **Báo cáo & Xuất dữ liệu:** Xuất bảng tổng hợp ngày CTXH theo Lớp / Khoa / Sinh viên ra **Excel / PDF**.
- **Nhật ký hệ thống (Audit Log):** Ghi nhận chi tiết ai đã tạo/sửa/duyệt/xử lý điểm danh/cộng ngày CTXH và thời điểm thực hiện.

---

### 3.7. Các Tính Năng Cơ Bản & Bổ Trợ
- **Thông báo trong ứng dụng (In-app Notifications qua SignalR):** Thông báo real-time ngay trên giao diện web (mở điểm danh, duyệt hoạt động, hoạt động bắt buộc mới, kết quả cộng ngày CTXH, kết quả xử lý khiếu nại...).
- **Email:** Chỉ sử dụng cho gửi **OTP reset mật khẩu**.
- **Tìm kiếm, Lọc, Sắp xếp, Phân trang** đồng nhất cho mọi danh sách.
- **Trang chủ / Tin tức / Quy định CTXH:** Hiển thị các hoạt động nổi bật và hướng dẫn quy định tính ngày CTXH.

---

## 4. Quy Tắc Nghiệp Vụ Cốt Lõi (Business Rules)

1. **Kiểu dữ liệu ngày CTXH:** Lưu bằng kiểu số thập phân (`decimal`, ví dụ `0.5`, `1.0`, `1.5`), mục tiêu mặc định là `8.0` ngày.
2. **Giới hạn đăng ký:** Không giới hạn tổng số hoạt động sinh viên được đăng ký, nhưng **chặn tuyệt đối 2 hoạt động trùng khung giờ**.
3. **Thứ tự ưu tiên khi đông người đăng ký:** Ưu tiên đối tượng/khóa nằm trong **Whitelist** trước; nếu không có ưu tiên thì theo cơ chế **ai đăng ký trước được trước (First-Come, First-Served)** với khóa đồng thời (Concurrency Control) đảm bảo không vượt slot.
4. **Quy định hủy & vắng mặt:** Hủy tự do trong thời gian mở đăng ký; sau khi đóng đăng ký phải gửi lý do chờ duyệt. Vắng mặt không phép ở hoạt động bắt buộc hoặc đã đăng ký sẽ bị **cảnh báo đỏ & cảnh báo trừ điểm rèn luyện**.
5. **Bảo toàn dữ liệu hoạt động đã kết thúc:** **Chặn xóa hoàn toàn** (cả hard delete lẫn soft delete) đối với hoạt động đã kết thúc & đã cộng ngày CTXH; chỉ tự động ẩn vào khu vực lưu trữ sau một khoảng thời gian và vẫn cho phép xem lại.

---

## 5. Yêu Cầu Phi Chức Năng (Non-Functional Requirements)

- **Giao diện & Trải nghiệm (UI/UX):**
  - Sử dụng **DTHU Kit** (MCP `dthu-ui`), tận dụng hợp lý các components, blocks và templates của bộ kit.
  - Bắt buộc **Responsive** trên Desktop, Tablet, Mobile.
  - **Không sử dụng Gradient** theo quy tắc dự án.
- **Đồng bộ Real-time:**
  - Sử dụng **SignalR** để đồng bộ real-time cho toàn bộ các luồng cần thiết (số slot đăng ký còn lại, kích hoạt/đóng nút điểm danh, thông báo in-app, trạng thái duyệt...).
- **Bảo mật:**
  - Mật khẩu băm bằng **BCrypt**; xác thực **JWT (Access + Refresh Token)**; phân quyền **Dynamic RBAC**.
  - **Rate Limit:** Giới hạn **5 lần / 1 phút** cho các API nhạy cảm (đăng nhập, gửi OTP quên mật khẩu).
- **Hiệu năng & Toàn vẹn dữ liệu:**
  - **Concurrency Safety** khi đăng ký hoạt động đông người cùng lúc.
  - Hybrid ORM: **Entity Framework Core** (ghi, transaction, migrations) kết hợp **Dapper** (truy vấn đọc phức tạp, báo cáo, danh sách lớn) trên **PostgreSQL**.
- **Logging & Kiểm thử:**
  - Ghi log bằng **Serilog**; viết Unit Test thực chất bằng **xUnit + Moq** cho các nghiệp vụ lõi (slot concurrency, trùng giờ, GPS outlier, cộng ngày CTXH, OTP, Dynamic RBAC).

---

## 6. Phân Giai Đoạn Triển Khai (Roadmap)

Đã được bóc tách chi tiết thành **8 Plan (Plan 0 → Plan 7)** hỗ trợ làm song song tại [`Ke_hoach/plans/README.md`](../Ke_hoach/plans/README.md) và bản thiết kế tổng thể [`Ke_hoach/2026-12-27-ctxh-system-design.md`](../Ke_hoach/2026-12-27-ctxh-system-design.md).

---

## 7. Ngoài Phạm Vi Dự Án (Out of Scope)

- Không làm ứng dụng Mobile Native (chỉ phát triển Web Responsive).
- Không tích hợp thanh toán trực tuyến.
- Không tích hợp SSO thật của nhà trường (trừ khi có yêu cầu bổ sung sau).
- Không gửi email thông báo đại trà (Email chỉ dùng gửi OTP reset mật khẩu).
- **Nguyên tắc kỷ luật cho AI Agent:** Không tự ý thêm tính năng hoặc thực hiện việc ngoài phạm vi tài liệu này nếu chưa hỏi và được người dùng đồng ý; không thao tác ngoài thư mục dự án được giao.

---

## 8. Ý Tưởng Mở Rộng (Backlog — Không Phải Cốt Lõi)

> Các tính năng phụ chỉ xem xét thực hiện sau khi hoàn thiện toàn bộ hệ thống cốt lõi (không tự ý triển khai trước):
- Hệ thống & cơ chế **Thành tựu (Achievements / Badges)**.
- Hệ thống & cơ chế **Bảng xếp hạng (Leaderboard)**.
