"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BarChart3,
  CalendarCheck2,
  ClipboardList,
  FolderTree,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"
import { NotificationBell } from "@/components/notifications/notification-bell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"

interface AdminNavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  requiredAnyPermissions?: string[]
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    label: "Tổng quan",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    label: "Vai trò & Quyền",
    href: "/admin/roles",
    icon: ShieldCheck,
    requiredAnyPermissions: ["roles.manage"],
  },
  {
    label: "Danh mục",
    href: "/admin/catalogs",
    icon: FolderTree,
    requiredAnyPermissions: ["catalogs.manage"],
  },
  {
    label: "Tài khoản",
    href: "/admin/users",
    icon: Users,
    requiredAnyPermissions: ["users.manage", "users.import"],
  },
  {
    label: "Hoạt động",
    href: "/admin/activities",
    icon: CalendarCheck2,
    requiredAnyPermissions: ["activities.create", "activities.manage", "activities.approve"],
  },
  {
    label: "Điểm danh",
    href: "/admin/attendance",
    icon: ClipboardList,
    requiredAnyPermissions: ["attendance.manage"],
  },
  {
    label: "Báo cáo",
    href: "/admin/reports",
    icon: BarChart3,
    requiredAnyPermissions: ["reports.view", "reports.export"],
  },
  {
    label: "Nhật ký",
    href: "/admin/audit-logs",
    icon: ScrollText,
    requiredAnyPermissions: ["audit.view"],
  },
]

function AdminSidebarNav({
  items,
  pathname,
  onNavigate,
}: {
  items: AdminNavItem[]
  pathname: string
  onNavigate?: () => void
}) {
  return (
    <nav className="flex-1 space-y-1 p-3">
      {items.map((item) => {
        const Icon = item.icon
        const isActive =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(item.href)

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-3 py-2 text-control font-medium transition-colors",
              isActive
                ? "bg-sidebar-primary text-sidebar-primary-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { user, isLoading, isAuthenticated, canAccessAdmin, hasAnyPermission, logout } = useAuth()
  const [drawerOpen, setDrawerOpen] = React.useState(false)

  const visibleNavItems = React.useMemo(
    () =>
      ADMIN_NAV_ITEMS.filter(
        (item) => !item.requiredAnyPermissions || hasAnyPermission(item.requiredAnyPermissions),
      ),
    [hasAnyPermission],
  )

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-frame text-muted-foreground">
        Đang kiểm tra quyền truy cập...
      </div>
    )
  }

  if (!isAuthenticated || !canAccessAdmin) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-frame px-4 py-10">
        <Card className="w-full max-w-[440px]">
          <CardHeader className="flex-col items-start gap-2">
            <Badge variant="destructive">403 Forbidden</Badge>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="size-5 text-destructive" />
              Không có quyền truy cập trang Quản trị
            </CardTitle>
            <CardDescription>
              Khu vực này chỉ dành cho Quản trị viên, Ban tổ chức và Cán bộ Khoa được phân quyền.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/">
                <Home />
                Về Trang chủ
              </Link>
            </Button>
            {!isAuthenticated && (
              <Button asChild variant="outline">
                <Link href="/login">Đăng nhập</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </main>
    )
  }

  return (
    <div className="min-h-screen flex bg-frame text-foreground">
      {/* Desktop Fixed Sidebar — Flat solid --sidebar color */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-4">
          <span className="flex size-8 items-center justify-center rounded-md bg-dthu-gold text-dthu-navy-dark text-caption font-bold">
            CTXH
          </span>
          <div className="min-w-0">
            <p className="truncate text-control font-bold text-white">Quản trị CTXH</p>
            <p className="truncate text-micro text-sidebar-foreground/80">Dynamic RBAC Shell</p>
          </div>
        </div>

        <AdminSidebarNav items={visibleNavItems} pathname={pathname} />

        <div className="border-t border-sidebar-border p-3 space-y-2">
          <Button
            asChild
            size="sm"
            variant="ghost"
            className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
          >
            <Link href="/">
              <Home />
              Về Trang chủ
            </Link>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void logout()}
            className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
          >
            <LogOut />
            Đăng xuất
          </Button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="bg-sidebar text-sidebar-foreground border-sidebar-border p-0">
          <SheetHeader>
            <SheetTitle className="text-white">Quản trị CTXH</SheetTitle>
            <SheetDescription className="text-sidebar-foreground/80">
              Menu động theo phân quyền
            </SheetDescription>
          </SheetHeader>
          <AdminSidebarNav
            items={visibleNavItems}
            pathname={pathname}
            onNavigate={() => setDrawerOpen(false)}
          />
          <div className="mt-auto border-t border-sidebar-border p-3 space-y-2">
            <Button
              asChild
              size="sm"
              variant="ghost"
              className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
            >
              <Link href="/" onClick={() => setDrawerOpen(false)}>
                <Home />
                Về Trang chủ
              </Link>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDrawerOpen(false)
                void logout()
              }}
              className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
            >
              <LogOut />
              Đăng xuất
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-chrome flex h-16 items-center justify-between gap-4 border-b border-border bg-card px-4 lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở menu quản trị"
            >
              <Menu />
            </Button>
            <h1 className="truncate text-title font-bold text-foreground">
              Không gian Quản trị
            </h1>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <NotificationBell />
            <div className="hidden sm:flex items-center gap-1.5">
              {user?.roles.map((role) => (
                <Badge key={role} variant="info">
                  {role}
                </Badge>
              ))}
            </div>
            <span className="truncate text-small font-semibold text-foreground max-w-[160px]">
              {user?.fullName}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  )
}
