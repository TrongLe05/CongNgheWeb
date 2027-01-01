# Tài Liệu API — Plan 7 (Reports & Audit Logs)

> **Auth:** Bearer JWT + Permission tương ứng (`reports.view`, `reports.export`, `audit.view`).

---

## 1. Dashboard Tổng Quan
- **Endpoint:** `GET /api/v1/reports/dashboard?semesterId={uuid}&facultyId={uuid}`
- **Thành công (`200 OK`):**
```json
{
  "totalStudents": 1250,
  "totalActivities": 34,
  "averageAttendanceRatePercent": 88.5,
  "studentsMetTargetCount": 720,
  "studentsBelowTargetCount": 530,
  "monthlyActivities": [
    { "month": "2026-09", "activityCount": 8, "participantCount": 640 },
    { "month": "2026-10", "activityCount": 12, "participantCount": 980 }
  ]
}
```
- **Lỗi:** `403 Forbidden` (Cán bộ/BTC Khoa A yêu cầu `facultyId` của Khoa B). *(Ghi chú: Với `EXTERNAL` Organizer, dữ liệu trả về tự động giới hạn chỉ trong phạm vi các hoạt động có `created_by = currentUserId`.)*

---

## 2. Bảng Tổng Hợp Ngày CTXH (Xem Trước)
- **Endpoint:** `GET /api/v1/reports/social-work?facultyId=&classId=&semesterId=&completionStatus=ALL|COMPLETED|INCOMPLETE&search=&sortBy=&sortOrder=&page=1&pageSize=20`
- **Thành công (`200 OK`):** Danh sách phân trang chỉ gồm `STUDENT` có `is_deleted = false` (kèm cả SV `0.0` ngày): `studentCode`, `fullName`, `className`, `facultyName`, `semesterDays` (trong học kỳ lọc), `cumulativeTotalDays` (tổng toàn khóa), `targetDays: 8.0`, `isCompleted` (`cumulativeTotalDays >= 8.0`), `absentWarningCount` (chỉ đếm bản ghi `is_revoked = false`).

---

## 3. Xuất Báo Cáo Excel / PDF
- **Endpoint:** `GET /api/v1/reports/social-work/export?format=xlsx|pdf&facultyId=&classId=&semesterId=&completionStatus=`
- **Thành công (`200 OK`):**
  - `format=xlsx`: `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, file `.xlsx`, hiển thị ngày giờ theo **`Asia/Ho_Chi_Minh` (`UTC+7`)**.
  - `format=pdf`: `Content-Type: application/pdf`, file `.pdf` (QuestPDF `LicenseType.Community` + nhúng font `.ttf` tiếng Việt UTF-8).
- **Lỗi:** `400 Bad Request` (`format` không hợp lệ), `403 Forbidden` (vượt phạm vi Khoa/External).

---

## 4. Tra Cứu Nhật Ký Hệ Thống (Audit Logs)
- **Endpoint:** `GET /api/v1/audit-logs?actorId=&entityName=&action=&fromUtc=&toUtc=&sortBy=createdAt&sortOrder=desc&page=1&pageSize=20`
- **Auth:** Bearer JWT + Permission `audit.view`.
- **Thành công (`200 OK`):**
```json
{
  "items": [
    {
      "id": "uuid-log",
      "actorId": "uuid-admin",
      "actorName": "Quản trị viên",
      "action": "ACTIVITY_APPROVED",
      "entityName": "Activity",
      "entityId": "uuid-act",
      "beforeData": { "status": "PENDING" },
      "afterData": { "status": "UPCOMING" },
      "ipAddress": "14.161.x.x",
      "createdAt": "2026-12-27T09:00:00Z"
    }
  ],
  "totalCount": 152,
  "page": 1,
  "pageSize": 20
}
```
- **Lỗi:** `403 Forbidden` (không có quyền `audit.view`).
