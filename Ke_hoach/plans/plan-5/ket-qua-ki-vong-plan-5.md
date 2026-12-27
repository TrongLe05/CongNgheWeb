# Kết Quả Kỳ Vọng — Plan 5 (Đăng Ký, Hoạt Động Bắt Buộc, Whitelist & Waitlist)

Sau khi hoàn thành **Plan 5**, toàn bộ luồng đăng ký, ưu tiên và quản lý danh sách tham gia hoạt động vận hành trọn vẹn:

## 1. Panel Đăng Ký Trên Trang Chi Tiết Hoạt Động (`/activities/[id]`)
- **Hiển thị trực quan:** Số chỗ `đã đăng ký / tối đa`, số người đang trong Waitlist, nhãn ưu tiên Whitelist (nếu đang mở sớm cho Khóa/Khoa ưu tiên), hoặc nhãn **Bạn đã được tự động gán (Hoạt động bắt buộc)**.
- **Luồng thao tác Sinh viên:**
  - Bấm **Đăng ký tham gia** → gọi `POST /api/v1/activities/{id}/registrations` → cập nhật trạng thái (`Đã đăng ký` hoặc `Danh sách chờ`). Nếu trùng giờ → hiện thông báo lỗi `409` chỉ rõ hoạt động bị trùng.
  - Còn hạn đăng ký: bấm **Hủy đăng ký** → gọi `DELETE /api/v1/activities/{id}/registrations/me`.
  - Đã đóng đăng ký (hoặc Hoạt động bắt buộc trong hạn đến `end_time + 24h`): bấm **Gửi đơn xin hủy / xin phép vắng** → nhập lý do + tải minh chứng lên `evidences/` → gọi `POST /api/v1/activities/{id}/registrations/me/cancel-request`.

## 2. Trang Quản Lý Danh Sách Đăng Ký (`/admin/activities/[id]/registrations`)
- Hiển thị bảng sinh viên theo từng tab: **Đã đăng ký**, **Suất riêng (Whitelist)**, **Danh sách chờ (Waitlist)**, **Chờ duyệt hủy/xin phép**.
- **Cấu hình Whitelist:** Nút mở panel/modal thêm, sửa, xóa quy tắc Whitelist (mở sớm / suất riêng `separateQuotaLimit`) → gọi `GET/PUT /api/v1/activities/{id}/whitelists`.
- **Loại sinh viên kèm lý do:** Trên từng dòng sinh viên có nút **Loại khỏi danh sách** → nhập lý do bắt buộc → gọi `DELETE /api/v1/activities/{id}/registrations/{regId}` (gửi thông báo cho SV và ghi Audit Log).
- Với tab **Chờ duyệt hủy/xin phép**: Cán bộ/BTC/Admin xem lý do + bấm xem minh chứng (Signed URL), rồi bấm **Duyệt** hoặc **Từ chối** (`PATCH .../cancel-review`).
- Nút **Xuất Excel** tải về file `.xlsx` danh sách tham gia để lưu trữ/đối chiếu.
