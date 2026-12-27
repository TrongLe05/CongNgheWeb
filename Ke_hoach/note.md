# Ghi Chú Cần Giải Quyết Sau (Project Notes)

> File này dùng để ghi lại các vấn đề kỹ thuật, cấu hình hoặc câu hỏi mở cần xử lý trong giai đoạn thiết kế chi tiết / triển khai.

---

## 1. Bản đồ chọn vị trí & lọc POI (Google Maps API Key)

- **Yêu cầu từ `Docs/cot-loi.md`:** Dùng **Google Maps** để chọn tọa độ địa điểm, thiết lập phạm vi (bán kính) điểm danh hợp lệ và **ẩn/lọc bớt các biểu tượng POI không cần thiết** (nhà hàng, quán ăn, cửa hàng...).
- **Vấn đề kỹ thuật đã ghi nhận:**
  - Nhúng `<iframe>` Google Maps không cần API Key nhưng chỉ xem tĩnh, **không** bấm chọn tọa độ, **không** vẽ vòng bán kính và **không** ẩn được biểu tượng POI.
  - Dùng **Google Maps JavaScript API** (hỗ trợ `styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }]`, `clickableIcons: false`, bắt sự kiện click lấy `lat/lng` và vẽ vòng bán kính) **bắt buộc phải có API Key** (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`).
- **Việc cần quyết định / chuẩn bị sau:**
  - [ ] Chuẩn bị Google Maps Platform API Key (gói miễn phí / demo key) và cấu hình vào `.env` (không commit key thật lên Git).
  - [ ] Bọc bản đồ trong 1 component tách biệt (`MapPicker`) để nếu cần chuyển sang phương án không cần key (ví dụ: Leaflet + CartoDB Positron clean tiles) khi demo chỉ cần thay đúng 1 component.
