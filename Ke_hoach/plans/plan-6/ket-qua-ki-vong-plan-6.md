# Kết Quả Kỳ Vọng — Plan 6 (Điểm Danh GPS, SignalR Real-Time & Thông Báo)

Sau khi hoàn thành **Plan 6**, toàn bộ luồng điểm danh thông minh, đồng bộ real-time và thông báo hoạt động mượt mà trên cả máy tính lẫn điện thoại:

## 1. Trải Nghiệm Sinh Viên (Trang `/activities/[id]` & Chuông Thông Báo)
- **Khi chưa mở điểm danh:** Nút Điểm danh ở trạng thái chờ/ẩn.
- **Khi Cán bộ/BTC bấm Mở điểm danh:** Nhờ **SignalR**, ngay lập tức (không cần F5) nút **Điểm danh ngay** sáng lên trên điện thoại sinh viên (kèm chuông thông báo trên Header nhảy số chưa đọc).
- **Khi SV bấm Điểm danh:** Trình duyệt xin quyền vị trí (`Geolocation`) → gửi `(lat, lng)` lên `POST /api/v1/attendance-sessions/{sid}/check-in` → hiển thị ngay trạng thái:
  - *Đã ghi nhận hợp lệ* (sẽ tự động cộng ngày CTXH sau khi hoạt động kết thúc), hoặc
  - *Đang chờ xác minh vị trí* (nếu lệch bán kính / cụm > 100m).
- **Khiếu nại:** Nếu bị đánh bất thường hoặc quên bấm điểm danh khi có mặt, SV bấm **Gửi khiếu nại** → nhập giải trình + tải ảnh minh chứng (lên `evidences/`) → gọi `POST /api/v1/activities/{id}/appeals`.

## 2. Trải Nghiệm Cán Bộ / BTC / Admin (`/admin/attendance`)
- **Bảng điều khiển điểm danh:** Nút **Mở điểm danh** (tạo phiên chính + bắn SignalR), nút **Đóng điểm danh**, nút **Hiện mã QR dự phòng**, và danh sách **Tick thủ công**.
- **Tab Phiên tự động chờ duyệt (`AUTO_FALLBACK`):** Nếu BTC quên mở điểm danh khi hết giờ, phiên tự động xuất hiện ở đây để BTC kiểm tra và bấm **Duyệt chốt điểm danh**.
- **Tab Ca bất thường & Khiếu nại:** Hiển thị các ca lệch `> 100m` hoặc ngoài bán kính kèm khoảng cách thực tế (mét), nút xem ảnh minh chứng (tải qua Signed URL bảo mật), và nút **Chấp nhận (Cộng ngày)** / **Từ chối**.
