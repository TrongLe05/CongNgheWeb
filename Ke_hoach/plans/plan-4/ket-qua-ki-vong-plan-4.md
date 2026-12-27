# Kết Quả Kỳ Vọng — Plan 4 (Hoạt Động, Google Maps `MapPicker` & Tự Động Lưu Trữ)

Sau khi hoàn thành **Plan 4**, người dùng có đầy đủ trải nghiệm xem, tạo, duyệt và lưu trữ hoạt động CTXH:

## 1. Trang Danh Sách & Kho Lưu Trữ Hoạt Động (`/activities`)
- **Giao diện:** Thanh tìm kiếm, bộ lọc (Trạng thái, Khoa/Đơn vị, Bắt buộc/Không bắt buộc, Học kỳ), sắp xếp, phân trang, và **2 tab: Hoạt động hiện hành | Kho lưu trữ** (chứa hoạt động đã kết thúc được tự động ẩn nhưng vẫn xem lại được đầy đủ).
- **Luồng thao tác:** Khi đổi bộ lọc hoặc chuyển tab → gọi `GET /api/v1/activities` hoặc `GET /api/v1/activities/archived` → hiển thị thẻ hoạt động (ảnh bìa từ Supabase `covers/`, số ngày CTXH, thời gian, nhãn `Bắt buộc` nếu có).

## 2. Trang Chi Tiết Hoạt Động (`/activities/[id]`)
- Hiển thị đầy đủ thông tin, mô tả, số ngày CTXH (`0.5`, `1.0`...), đối tượng áp dụng, thời gian mở/đóng đăng ký, và **Minimap Google Maps** hiển thị ghim địa điểm + vòng tròn phạm vi điểm danh hợp lệ.
- Có vùng gắn sẵn (slot) cho panel Đăng ký (Plan 5) và nút Điểm danh (Plan 6).

## 3. Trang Quản Trị Hoạt Động (`/admin/activities`)
- **Tạo / Sửa hoạt động:**
  - Upload ảnh bìa (`POST /api/v1/files/upload`, `folder=covers`).
  - Dùng **`MapPicker`** (Google Maps đã lọc sạch biểu tượng nhà hàng/quán ăn) bấm chọn tọa độ trên bản đồ và kéo/nhập bán kính điểm danh hợp lệ (mét).
  - Bật/tắt cờ **Hoạt động bắt buộc**, chọn đối tượng áp dụng (Toàn trường / Khoa / Khóa / Lớp), và thêm/xóa các quy tắc **Whitelist** (ưu tiên mở đăng ký sớm theo Khóa/Khoa/Role hoặc suất riêng `separateQuotaLimit`).
  - Bấm **Lưu Nháp** (`isDraft = true`) hoặc **Đăng / Gửi duyệt** → gọi `POST /api/v1/activities` (nếu là Cán bộ → trạng thái `Chờ duyệt`; nếu là BTC/Admin → công bố ngay).
- **Duyệt hoạt động:** Tab `Chờ duyệt` hiển thị các hoạt động do Cán bộ tạo trong phạm vi Khoa/Trường để BTC/Admin bấm **Duyệt** (`POST /{id}/approve`) hoặc **Từ chối** (`POST /{id}/reject` kèm lý do).
- Hoạt động `Đã kết thúc` ẩn/vô hiệu hóa nút Xóa (đảm bảo bảo toàn lịch sử CTXH).
