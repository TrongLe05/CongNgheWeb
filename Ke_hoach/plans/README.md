# Kế Hoạch Triển Khai — Quản Lý Hoạt Động Công Tác Xã Hội

> **Bản thiết kế nguồn (Spec):** [`Ke_hoach/2026-12-27-ctxh-system-design.md`](../2026-12-27-ctxh-system-design.md)  
> **Quy tắc bắt buộc:** [`AI/Rule/rule.md`](../../AI/Rule/rule.md)

## Sơ Đồ Phụ Thuộc & Khả Năng Làm Song Song

```mermaid
flowchart TD
    P0["Plan 0: Nền tảng, Supabase DB/Storage,\nDocker, CI/CD, Deploy Vercel & Render"]
    P1["Plan 1: Auth (Login/OTP/Force Change),\nTrang chủ & Khung Admin cơ bản"]

    P2["Plan 2: Dynamic RBAC\n& Danh mục (Catalogs)"]
    P3["Plan 3: Quản lý Users,\nImport Excel & Hồ sơ SV"]
    P4["Plan 4: Quản lý Hoạt động,\nMapPicker & Lưu trữ"]
    P5["Plan 5: Đăng ký, Bắt buộc,\nWhitelist & Waitlist"]
    P6["Plan 6: Điểm danh GPS,\nSignalR & Thông báo"]
    P7["Plan 7: Dashboard, Báo cáo\nExcel/PDF & Audit Log"]

    P0 --> P1
    P1 --> P2
    P1 --> P3
    P1 --> P4
    P1 --> P5
    P1 --> P6
    P1 --> P7
```

## Cấu Trúc Bộ Tài Liệu Trong Từng Thư Mục `plan-x/`
Mỗi thư mục `Ke_hoach/plans/plan-x/` chứa trọn bộ **4 file** để thành viên phụ trách đọc và làm độc lập:
1. `plan-x-<ten>.md` — Kế hoạch kỹ thuật & danh sách task TDD.
2. `testcase-plan-x.md` — Bộ test case chi tiết (Happy path, lỗi input, edge cases, bảo mật).
3. `ket-qua-ki-vong-plan-x.md` — Kỳ vọng giao diện, luồng tương tác người dùng và API được gọi.
4. `docs-api-plan-x.md` — Tài liệu hợp đồng API (Method, URL, Request, Response thành công & lỗi `ProblemDetails`).

## Danh Sách Các Plan

| Plan | Thư mục | Kế hoạch | Testcase | Kết quả kỳ vọng | Docs API | Song song? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Plan 0** | `plan-0/` | [Plan](./plan-0/plan-0-foundation-infra-cicd.md) | [Testcase](./plan-0/testcase-plan-0.md) | [Kỳ vọng](./plan-0/ket-qua-ki-vong-plan-0.md) | [API](./plan-0/docs-api-plan-0.md) | Làm đầu tiên |
| **Plan 1** | `plan-1/` | [Plan](./plan-1/plan-1-auth-home-admin-shell.md) | [Testcase](./plan-1/testcase-plan-1.md) | [Kỳ vọng](./plan-1/ket-qua-ki-vong-plan-1.md) | [API](./plan-1/docs-api-plan-1.md) | Sau Plan 0 |
| **Plan 2** | `plan-2/` | [Plan](./plan-2/plan-2-rbac-catalogs.md) | [Testcase](./plan-2/testcase-plan-2.md) | [Kỳ vọng](./plan-2/ket-qua-ki-vong-plan-2.md) | [API](./plan-2/docs-api-plan-2.md) | ✅ Song song |
| **Plan 3** | `plan-3/` | [Plan](./plan-3/plan-3-users-import-profile.md) | [Testcase](./plan-3/testcase-plan-3.md) | [Kỳ vọng](./plan-3/ket-qua-ki-vong-plan-3.md) | [API](./plan-3/docs-api-plan-3.md) | ✅ Song song |
| **Plan 4** | `plan-4/` | [Plan](./plan-4/plan-4-activities-map-lifecycle.md) | [Testcase](./plan-4/testcase-plan-4.md) | [Kỳ vọng](./plan-4/ket-qua-ki-vong-plan-4.md) | [API](./plan-4/docs-api-plan-4.md) | ✅ Song song |
| **Plan 5** | `plan-5/` | [Plan](./plan-5/plan-5-registrations-whitelist-waitlist.md) | [Testcase](./plan-5/testcase-plan-5.md) | [Kỳ vọng](./plan-5/ket-qua-ki-vong-plan-5.md) | [API](./plan-5/docs-api-plan-5.md) | ✅ Song song |
| **Plan 6** | `plan-6/` | [Plan](./plan-6/plan-6-attendance-gps-signalr-notifications.md) | [Testcase](./plan-6/testcase-plan-6.md) | [Kỳ vọng](./plan-6/ket-qua-ki-vong-plan-6.md) | [API](./plan-6/docs-api-plan-6.md) | ✅ Song song |
| **Plan 7** | `plan-7/` | [Plan](./plan-7/plan-7-dashboard-reports-audit.md) | [Testcase](./plan-7/testcase-plan-7.md) | [Kỳ vọng](./plan-7/ket-qua-ki-vong-plan-7.md) | [API](./plan-7/docs-api-plan-7.md) | ✅ Song song |
