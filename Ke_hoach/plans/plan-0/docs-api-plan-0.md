# Tài Liệu API — Plan 0 (Health Check & Chuẩn Hợp Đồng Chung)

> **Base URL:** `/api/v1` (trừ `/health`). Mọi phản hồi lỗi đều tuân thủ chuẩn RFC 7807 **`ProblemDetails`**.

---

## 1. Kiểm Tra Sức Khỏe Hệ Thống
- **Endpoint:** `GET /health`
- **Auth:** Công khai (Public — dùng cho Render & Docker health check).
- **Thành công (`200 OK`):**
```json
{
  "status": "Healthy",
  "database": "Connected",
  "timestampUtc": "2026-12-27T08:00:00Z"
}
```
- **Lỗi (`503 Service Unavailable`):** Khi không kết nối được PostgreSQL.

---

## 2. Chuẩn Hợp Đồng Chung (Áp Dụng Cho Toàn Bộ Plan 1–7)

### 2.1. Chuẩn Phân Trang (`PagedResult<T>`)
Mọi endpoint danh sách đều nhận query `page` (mặc định `1`), `pageSize` (mặc định `20`, tối đa `100`), `search`, `sortBy`, `sortOrder` (`asc` | `desc`) và trả về cấu trúc thống nhất:
```json
{
  "items": [],
  "page": 1,
  "pageSize": 20,
  "totalCount": 125,
  "totalPages": 7
}
```

### 2.2. Chuẩn Phản Hồi Lỗi (`ProblemDetails` — RFC 7807)
```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.5.10",
  "title": "Conflict",
  "status": 409,
  "detail": "Bạn đã đăng ký một hoạt động khác trùng khung giờ này.",
  "instance": "/api/v1/activities/9f1c2b3a/registrations",
  "traceId": "00-4bf92f3577b34da6a3ce929d0e0e4736-00"
}
```

> *Lưu ý:* Các endpoint HTTP `POST /api/v1/files/upload` và `GET /api/v1/files/signed-url` sử dụng `IFileStorageService` của Plan 0 nhưng được khai báo và kiểm thử bảo mật JWT/RBAC tại **Plan 1** (`plan-1/docs-api-plan-1.md`).
