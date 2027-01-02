"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  BarChart3,
  CalendarCheck2,
  ClipboardList,
  FolderTree,
  Home,
  LayoutDashboard,
  LogOut,
  Moon,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Sun,
  User,
  Users,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { AppLayout, type AppLayoutGroup, type AppLayoutShortcut } from "@/components/blocks/app-layout"
import { NotificationBell } from "@/components/notifications/notification-bell"
import { Badge } from "@/components/ui/badge"
import { PageBreadcrumb, type BreadcrumbItem } from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"

const THEME_STORAGE_KEY = "ctxh_theme"
const THEME_EVENT = "ctxh-theme-change"

function subscribeTheme(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {}
  const handler = () => onStoreChange()
  window.addEventListener(THEME_EVENT, handler)
  window.addEventListener("storage", handler)
  return () => {
    window.removeEventListener(THEME_EVENT, handler)
    window.removeEventListener("storage", handler)
  }
}

function getThemeSnapshot(): boolean {
  if (typeof window === "undefined") return false
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
  return saved === "dark" || (saved === null && document.documentElement.classList.contains("dark"))
}

function getServerThemeSnapshot(): boolean {
  return false
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "QT"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function getHandle(email: string, studentCode: string | null): string {
  if (studentCode && studentCode.trim()) return `@${studentCode.trim()}`
  const localPart = email.split("@")[0]?.trim()
  return localPart ? `@${localPart}` : "@admin"
}

interface AdminRouteConfig {
  id: string
  label: string
  href: string
  icon: React.ReactNode
  section?: string
  children?: { label: string; href: string }[]
  requiredAnyPermissions?: string[]
}

const ADMIN_ROUTES: AdminRouteConfig[] = [
  {
    id: "dashboard",
    label: "Tổng quan",
    href: "/admin",
    icon: <LayoutDashboard />,
  },
  // 1. Chu trình vận hành CTXH: Tổ chức hoạt động -> Điểm danh & khiếu nại -> Báo cáo tích lũy
  {
    id: "activities",
    label: "Quản lý hoạt động",
    href: "/admin/activities",
    icon: <CalendarCheck2 />,
    section: "Nghiệp vụ CTXH",
    requiredAnyPermissions: ["activities.create", "activities.manage", "activities.approve"],
  },
  {
    id: "attendance",
    label: "Điểm danh & Khiếu nại",
    href: "/admin/attendance",
    icon: <ClipboardList />,
    section: "Nghiệp vụ CTXH",
    requiredAnyPermissions: ["attendance.manage"],
  },
  {
    id: "reports",
    label: "Báo cáo tích lũy",
    href: "/admin/reports",
    icon: <BarChart3 />,
    section: "Nghiệp vụ CTXH",
    requiredAnyPermissions: ["reports.view", "reports.export"],
  },
  // 2. Nền tảng tổ chức: Danh mục đào tạo/CTXH (tách 5 trang riêng) -> Tài khoản người dùng
  {
    id: "catalogs",
    label: "Danh mục hệ thống",
    href: "/admin/catalogs/faculties",
    icon: <FolderTree />,
    section: "Danh mục & Nhân sự",
    requiredAnyPermissions: ["catalogs.manage"],
    children: [
      { label: "Khoa", href: "/admin/catalogs/faculties" },
      { label: "Khóa học", href: "/admin/catalogs/cohorts" },
      { label: "Lớp", href: "/admin/catalogs/classes" },
      { label: "Học kỳ / Năm học", href: "/admin/catalogs/semesters" },
      { label: "Loại hoạt động", href: "/admin/catalogs/categories" },
    ],
  },
  {
    id: "users",
    label: "Quản lý tài khoản",
    href: "/admin/users",
    icon: <Users />,
    section: "Danh mục & Nhân sự",
    requiredAnyPermissions: ["users.manage", "users.import"],
  },
  // 3. Quản trị bảo mật & kiểm toán: Phân quyền RBAC -> Nhật ký truy vết
  {
    id: "roles",
    label: "Vai trò & Phân quyền",
    href: "/admin/roles",
    icon: <ShieldCheck />,
    section: "Phân quyền & Giám sát",
    requiredAnyPermissions: ["roles.manage"],
  },
  {
    id: "audit-logs",
    label: "Nhật ký hệ thống",
    href: "/admin/audit-logs",
    icon: <ScrollText />,
    section: "Phân quyền & Giám sát",
    requiredAnyPermissions: ["audit.view"],
  },
]

const ADMIN_LOADING_SKELETON = (
  <div className="flex h-dvh bg-frame">
    <div className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar p-4 lg:flex lg:flex-col lg:gap-3">
      <Skeleton className="h-9 w-40 bg-white/10" />
      <Skeleton className="h-8 w-full bg-white/10" />
      <div className="mt-4 space-y-2">
        <Skeleton className="h-8 w-full bg-white/10" />
        <Skeleton className="h-8 w-full bg-white/10" />
        <Skeleton className="h-8 w-3/4 bg-white/10" />
      </div>
    </div>
    <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
      <h1 className="sr-only">Đang tải không gian quản trị CTXH</h1>
      <div className="flex h-14 items-center justify-between border-b border-border bg-card px-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="size-8 rounded-full" />
      </div>
      <div className="grid flex-1 grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
    </main>
  </div>
)

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isLoading, isAuthenticated, canAccessAdmin, hasAnyPermission, logout } = useAuth()

  const dark = React.useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot)

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
  }, [dark])

  const handleToggleTheme = React.useCallback(() => {
    if (typeof window === "undefined") return
    const next = !getThemeSnapshot()
    document.documentElement.classList.toggle("dark", next)
    window.localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light")
    window.dispatchEvent(new Event(THEME_EVENT))
  }, [])

  const handleNavigate = React.useCallback(
    (to: string) => {
      router.push(to)
    },
    [router],
  )

  const navGroups = React.useMemo<AppLayoutGroup[]>(
    () =>
      ADMIN_ROUTES.filter(
        (item) => !item.requiredAnyPermissions || hasAnyPermission(item.requiredAnyPermissions),
      ).map((item) => ({
        id: item.id,
        label: item.label,
        icon: item.icon,
        section: item.section,
        items: item.children
          ? item.children.map((c) => ({ label: c.label, to: c.href }))
          : [{ label: item.label, to: item.href }],
      })),
    [hasAnyPermission],
  )

  const shortcuts = React.useMemo<AppLayoutShortcut[]>(() => {
    const list: AppLayoutShortcut[] = []
    if (hasAnyPermission(["activities.create", "activities.manage", "activities.approve"])) {
      list.push({ to: "/admin/activities", label: "Hoạt động", icon: <CalendarCheck2 /> })
    }
    if (hasAnyPermission(["attendance.manage"])) {
      list.push({ to: "/admin/attendance", label: "Điểm danh", icon: <ClipboardList /> })
    }
    if (hasAnyPermission(["reports.view", "reports.export"])) {
      list.push({ to: "/admin/reports", label: "Báo cáo", icon: <BarChart3 /> })
    }
    list.push({ to: "/", label: "Cổng công khai", icon: <Home /> })
    return list
  }, [hasAnyPermission])

  const isKnownRoute = React.useCallback((route: string) => route.startsWith("/admin"), [])

  const resolveRouteTitle = React.useCallback((route: string) => {
    for (const r of ADMIN_ROUTES) {
      if (r.children) {
        const child = r.children.find((c) => c.href === route)
        if (child) return child.label
      }
      if (r.href === route) return r.label
    }
    if (route.includes("/registrations")) return "Danh sách đăng ký"
    const prefix = ADMIN_ROUTES.find((r) => r.href !== "/admin" && route.startsWith(r.href))
    return prefix?.label ?? "Quản trị CTXH"
  }, [])

  React.useEffect(() => {
    const title = resolveRouteTitle(pathname)
    document.title = `${title} | Quản trị CTXH — DTHU`
  }, [pathname, resolveRouteTitle])

  const breadcrumbs = React.useMemo<BreadcrumbItem[]>(() => {
    if (pathname === "/admin") return []
    const crumbs: BreadcrumbItem[] = [{ label: "Tổng quan", href: "/admin" }]
    for (const r of ADMIN_ROUTES) {
      if (r.children) {
        const child = r.children.find((c) => c.href === pathname)
        if (child) {
          crumbs.push({ label: r.label, href: r.href })
          crumbs.push({ label: child.label })
          return crumbs
        }
      }
      if (r.href === pathname) {
        crumbs.push({ label: r.label })
        return crumbs
      }
    }
    if (pathname.includes("/registrations")) {
      crumbs.push({ label: "Quản lý hoạt động", href: "/admin/activities" })
      crumbs.push({ label: "Danh sách đăng ký" })
      return crumbs
    }
    crumbs.push({ label: resolveRouteTitle(pathname) })
    return crumbs
  }, [pathname, resolveRouteTitle])

  const shellUser = React.useMemo(
    () => ({
      name: user?.fullName ?? "Quản trị viên",
      username: user ? getHandle(user.email, user.studentCode) : "@admin",
      initials: user ? getInitials(user.fullName) : "QT",
    }),
    [user],
  )

  const brandCompact = React.useMemo(
    () => (
      <Link href="/admin" aria-label="Quản trị CTXH" className="inline-flex items-center justify-center">
        <Image
          src="/logokonen.png"
          alt="Logo Trường Đại học Đồng Tháp"
          width={34}
          height={34}
          priority
          className="size-8 shrink-0 rounded-full border border-border bg-white object-contain p-0.5"
        />
      </Link>
    ),
    [],
  )

  const brandWide = React.useMemo(
    () => (
      <Link href="/admin" className="flex min-w-0 items-center gap-2.5 no-underline">
        <Image
          src="/logokonen.png"
          alt="Logo Trường Đại học Đồng Tháp"
          width={34}
          height={34}
          priority
          className="size-8 shrink-0 rounded-full border border-border bg-white object-contain p-0.5"
        />
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-control font-bold text-primary">Quản trị CTXH</span>
          <span className="block truncate text-micro text-subtle-foreground">ĐH Đồng Tháp</span>
        </span>
      </Link>
    ),
    [],
  )

  const toolbar = React.useMemo(
    () => (
      <div className="flex items-center gap-2 pr-1">
        <div className="hidden items-center gap-1.5 xl:flex">
          {user?.roles.map((role) => (
            <Badge key={role} variant="info">
              {role}
            </Badge>
          ))}
        </div>
        <NotificationBell tone="light" />
      </div>
    ),
    [user?.roles],
  )

  const userMenu = React.useMemo(
    () => (
      <>
        <DropdownMenuLabel className="truncate">{user?.fullName ?? "Quản trị viên"}</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => router.push("/profile")}>
          <User />
          Thông tin cá nhân
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push("/profile#bao-mat")}>
          <ShieldCheck />
          Bảo mật tài khoản
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={handleToggleTheme}>
          {dark ? <Sun /> : <Moon />}
          {dark ? "Giao diện sáng" : "Giao diện tối"}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push("/")}>
          <Home />
          Về cổng công khai
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => void logout()}>
          <LogOut />
          Đăng xuất
        </DropdownMenuItem>
      </>
    ),
    [user?.fullName, router, handleToggleTheme, dark, logout],
  )

  if (isLoading) {
    return ADMIN_LOADING_SKELETON
  }

  if (!isAuthenticated || !canAccessAdmin) {
    return (
      <main id="main-content" tabIndex={-1} className="flex min-h-screen items-center justify-center bg-frame px-4 py-10 outline-none">
        <Card className="w-full max-w-[440px]">
          <CardHeader className="flex-col items-start gap-2">
            <Badge variant="destructive">403 Forbidden</Badge>
            <h1 className="m-0 flex items-center gap-2 text-title leading-snug font-bold text-foreground">
              <ShieldAlert className="size-5 shrink-0 text-destructive" aria-hidden />
              Không có quyền truy cập trang Quản trị
            </h1>
            <CardDescription>
              Khu vực này chỉ dành cho Quản trị viên, Ban tổ chức và Cán bộ Khoa được phân quyền.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/">
                <Home aria-hidden />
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
    <AppLayout
      nav={navGroups}
      route={pathname}
      onNavigate={handleNavigate}
      shortcuts={shortcuts}
      homeRoute="/admin"
      homeIcon={<LayoutDashboard />}
      isKnown={isKnownRoute}
      routeTitle={resolveRouteTitle}
      defaultMenuExpanded
      brand={brandCompact}
      brandWide={brandWide}
      user={shellUser}
      toolbar={toolbar}
      userMenu={userMenu}
      searchPlaceholder="Tìm chức năng quản trị..."
    >
      {breadcrumbs.length > 0 && <PageBreadcrumb items={breadcrumbs} className="mb-2" />}
      {children}
    </AppLayout>
  )
}
