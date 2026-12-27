"use client"

import {
  BarChart3,
  CalendarCheck2,
  ClipboardList,
  FolderTree,
  ScrollText,
  ShieldCheck,
  Users,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const MODULE_CARDS = [
  {
    title: "Vai trò & Ma trận Quyền",
    plan: "Plan 2",
    description: "Quản lý Dynamic RBAC, phân quyền chi tiết và gán phạm vi Khoa.",
    icon: ShieldCheck,
    permissions: ["roles.manage"],
  },
  {
    title: "Danh mục Hệ thống",
    plan: "Plan 2",
    description: "Quản lý Khoa, Lớp, Khóa học, Học kỳ và Loại hoạt động CTXH.",
    icon: FolderTree,
    permissions: ["catalogs.manage"],
  },
  {
    title: "Quản lý Tài khoản & Import",
    plan: "Plan 3",
    description: "Tạo tài khoản lẻ, Import danh sách sinh viên từ Excel và quản lý trạng thái.",
    icon: Users,
    permissions: ["users.manage", "users.import"],
  },
  {
    title: "Quản lý Hoạt động CTXH",
    plan: "Plan 4",
    description: "Tạo, duyệt, chọn tọa độ MapPicker và quản lý vòng đời hoạt động.",
    icon: CalendarCheck2,
    permissions: ["activities.create", "activities.manage", "activities.approve"],
  },
  {
    title: "Điểm danh GPS & Khiếu nại",
    plan: "Plan 6",
    description: "Mở phiên điểm danh realtime, xử lý bất thường GPS và duyệt minh chứng.",
    icon: ClipboardList,
    permissions: ["attendance.manage"],
  },
  {
    title: "Dashboard & Báo cáo",
    plan: "Plan 7",
    description: "Thống kê tiến độ 8.0 ngày CTXH và xuất báo cáo Excel/PDF theo phạm vi.",
    icon: BarChart3,
    permissions: ["reports.view", "reports.export"],
  },
  {
    title: "Nhật ký Hệ thống",
    plan: "Plan 7",
    description: "Tra cứu lịch sử thao tác quản trị và kiểm toán dữ liệu.",
    icon: ScrollText,
    permissions: ["audit.view"],
  },
]

export default function AdminOverviewPage() {
  const { user, hasAnyPermission } = useAuth()

  const accessibleModules = MODULE_CARDS.filter((m) => hasAnyPermission(m.permissions))

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-heading font-bold text-foreground">
          Xin chào, {user?.fullName}
        </h2>
        <p className="text-body text-muted-foreground">
          Các phân hệ bên dưới được hiển thị tự động theo danh sách quyền Dynamic RBAC của tài khoản.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {accessibleModules.map((mod) => {
          const Icon = mod.icon
          return (
            <Card key={mod.title}>
              <CardHeader className="flex-row items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-md bg-accent text-primary">
                    <Icon className="size-4" />
                  </span>
                  <CardTitle>{mod.title}</CardTitle>
                </div>
                <Badge variant="outline">{mod.plan}</Badge>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-body text-muted-foreground">
                  {mod.description}
                </CardDescription>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
