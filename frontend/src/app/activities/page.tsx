"use client"

import * as React from "react"
import Link from "next/link"
import {
  Archive,
  Award,
  CalendarDays,
  Clock,
  Home,
  MapPin,
  Search,
  Shield,
  Users,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import {
  ACTIVITY_STATUS_LABELS,
  activityService,
  type ActivityStatus,
  type ActivitySummary,
} from "@/services/activity-service"
import { catalogService, type Faculty, type Semester } from "@/services/catalog-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

function getStatusVariant(status: ActivityStatus): "default" | "secondary" | "destructive" | "warning" | "success" | "info" | "outline" {
  switch (status) {
    case "REGISTRATION_OPEN":
      return "success"
    case "IN_PROGRESS":
      return "info"
    case "UPCOMING":
      return "default"
    case "PENDING":
      return "warning"
    case "REJECTED":
    case "CANCELLED":
      return "destructive"
    default:
      return "secondary"
  }
}

function formatDateTime(value: string | null) {
  if (!value) return "—"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export default function ActivitiesPage() {
  const { isAuthenticated, canAccessAdmin } = useAuth()
  const [tab, setTab] = React.useState<"active" | "archived">("active")
  const [search, setSearch] = React.useState("")
  const [status, setStatus] = React.useState("")
  const [facultyId, setFacultyId] = React.useState("")
  const [semesterId, setSemesterId] = React.useState("")
  const [mandatoryFilter, setMandatoryFilter] = React.useState<"" | "true" | "false">("")
  const [sortBy, setSortBy] = React.useState("startTime")
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("desc")
  const [page, setPage] = React.useState(1)

  const [faculties, setFaculties] = React.useState<Faculty[]>([])
  const [semesters, setSemesters] = React.useState<Semester[]>([])
  const [items, setItems] = React.useState<ActivitySummary[]>([])
  const [totalPages, setTotalPages] = React.useState(1)
  const [totalCount, setTotalCount] = React.useState(0)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!isAuthenticated) return
    Promise.all([
      catalogService.getFaculties({ page: 1, pageSize: 100 }).catch(() => null),
      catalogService.getSemesters({ page: 1, pageSize: 100 }).catch(() => null),
    ]).then(([facRes, semRes]) => {
      if (facRes) setFaculties(facRes.items)
      if (semRes) setSemesters(semRes.items)
    })
  }, [isAuthenticated])

  React.useEffect(() => {
    if (!isAuthenticated) return
    let active = true
    const params = {
      search: search.trim() || undefined,
      status: tab === "active" && status ? status : undefined,
      facultyId: facultyId || undefined,
      semesterId: semesterId || undefined,
      isMandatory: mandatoryFilter === "" ? undefined : mandatoryFilter === "true",
      sortBy,
      sortOrder,
      page,
      pageSize: 12,
    }
    const req =
      tab === "active"
        ? activityService.getActivities(params)
        : activityService.getArchivedActivities(params)

    req
      .then((res) => {
        if (!active) return
        setItems(res.items)
        setTotalPages(Math.max(1, res.totalPages))
        setTotalCount(res.totalCount)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof ApiError ? err.message : "Không thể tải danh sách hoạt động.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [isAuthenticated, tab, search, status, facultyId, semesterId, mandatoryFilter, sortBy, sortOrder, page])

  return (
    <div className="min-h-screen flex flex-col bg-frame text-foreground">
      {/* Flat DTHU Navy Header (No Gradient) */}
      <header className="sticky top-0 z-chrome border-b border-sidebar-border bg-dthu-navy text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-white">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-dthu-gold text-dthu-navy-dark font-bold">
              CTXH
            </span>
            <span className="truncate text-lead">Hoạt động Công tác Xã hội</span>
          </Link>

          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white">
              <Link href="/">
                <Home />
                Trang chủ
              </Link>
            </Button>
            {canAccessAdmin && (
              <Button asChild size="sm" variant="secondary">
                <Link href="/admin/activities">
                  <Shield />
                  Quản trị hoạt động
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 space-y-6">
        {!isAuthenticated ? (
          <Card>
            <CardHeader>
              <CardTitle>Đăng nhập để xem danh sách hoạt động CTXH</CardTitle>
              <CardDescription>
                Sinh viên và cán bộ cần đăng nhập tài khoản để xem, đăng ký và tra cứu kho lưu trữ hoạt động.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild>
                <Link href="/login">Đăng nhập ngay</Link>
              </Button>
            </CardFooter>
          </Card>
        ) : (
          <>
            {/* Tabs: Active vs Archive */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg border border-border bg-card p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={tab === "active" ? "default" : "ghost"}
                  onClick={() => {
                    setTab("active")
                    setPage(1)
                  }}
                >
                  <CalendarDays />
                  Hoạt động hiện hành
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={tab === "archived" ? "default" : "ghost"}
                  onClick={() => {
                    setTab("archived")
                    setPage(1)
                  }}
                >
                  <Archive />
                  Kho lưu trữ
                </Button>
              </div>
              <p className="text-small text-muted-foreground">
                Tổng cộng <span className="font-semibold text-foreground">{totalCount}</span> hoạt động
              </p>
            </div>

            {/* Filter Bar */}
            <Card>
              <CardContent className="pt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div className="relative sm:col-span-2">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(1)
                    }}
                    placeholder="Tìm tên hoạt động, địa điểm, đơn vị..."
                    className="pl-9"
                  />
                </div>

                {tab === "active" && (
                  <select
                    aria-label="Lọc theo trạng thái"
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value)
                      setPage(1)
                    }}
                    className="h-9 rounded-md border border-input bg-card px-3 text-small text-foreground"
                  >
                    <option value="">Tất cả trạng thái</option>
                    <option value="UPCOMING">Sắp mở</option>
                    <option value="REGISTRATION_OPEN">Đang mở đăng ký</option>
                    <option value="REGISTRATION_CLOSED">Đã đóng đăng ký</option>
                    <option value="IN_PROGRESS">Đang diễn ra</option>
                    <option value="ENDED">Đã kết thúc</option>
                  </select>
                )}

                <select
                  aria-label="Lọc theo Khoa"
                  value={facultyId}
                  onChange={(e) => {
                    setFacultyId(e.target.value)
                    setPage(1)
                  }}
                  className="h-9 rounded-md border border-input bg-card px-3 text-small text-foreground"
                >
                  <option value="">Tất cả Khoa / Đơn vị</option>
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Lọc theo Học kỳ"
                  value={semesterId}
                  onChange={(e) => {
                    setSemesterId(e.target.value)
                    setPage(1)
                  }}
                  className="h-9 rounded-md border border-input bg-card px-3 text-small text-foreground"
                >
                  <option value="">Tất cả Học kỳ</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Lọc bắt buộc"
                  value={mandatoryFilter}
                  onChange={(e) => {
                    setMandatoryFilter(e.target.value as "" | "true" | "false")
                    setPage(1)
                  }}
                  className="h-9 rounded-md border border-input bg-card px-3 text-small text-foreground"
                >
                  <option value="">Tất cả hình thức</option>
                  <option value="true">Bắt buộc</option>
                  <option value="false">Tự chọn</option>
                </select>

                <select
                  aria-label="Sắp xếp"
                  value={`${sortBy}:${sortOrder}`}
                  onChange={(e) => {
                    const [col, dir] = e.target.value.split(":")
                    setSortBy(col)
                    setSortOrder(dir as "asc" | "desc")
                    setPage(1)
                  }}
                  className="h-9 rounded-md border border-input bg-card px-3 text-small text-foreground"
                >
                  <option value="startTime:desc">Ngày diễn ra (Mới nhất)</option>
                  <option value="startTime:asc">Ngày diễn ra (Sớm nhất)</option>
                  <option value="socialWorkDays:desc">Số ngày CTXH (Cao → Thấp)</option>
                  <option value="title:asc">Tên hoạt động (A → Z)</option>
                </select>
              </CardContent>
            </Card>

            {error && (
              <Alert variant="destructive">
                <AlertTitle>Lỗi tải dữ liệu</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {loading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((n) => (
                  <Card key={n} className="h-64 animate-pulse bg-muted/40" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  {tab === "archived"
                    ? "Kho lưu trữ hiện chưa có hoạt động nào."
                    : "Không tìm thấy hoạt động nào phù hợp với bộ lọc."}
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {items.map((activity) => (
                  <Card key={activity.id} className="flex flex-col overflow-hidden">
                    {activity.coverImageUrl ? (
                      <div className="h-36 w-full border-b border-border bg-muted flex items-center justify-center overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={activity.coverImageUrl}
                          alt={activity.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-24 w-full items-center justify-between border-b border-border bg-muted/50 px-4">
                        <span className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
                          {activity.categoryName || "Hoạt động CTXH"}
                        </span>
                        <Award className="size-5 text-primary" />
                      </div>
                    )}

                    <CardHeader className="space-y-2 pb-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={getStatusVariant(activity.status)}>
                          {ACTIVITY_STATUS_LABELS[activity.status] ?? activity.status}
                        </Badge>
                        {activity.isMandatory && <Badge variant="destructive">Bắt buộc</Badge>}
                        <Badge variant="info">{activity.socialWorkDays.toFixed(1)} ngày CTXH</Badge>
                      </div>
                      <CardTitle className="line-clamp-2 text-lead">{activity.title}</CardTitle>
                      <CardDescription className="truncate">
                        {activity.organizerUnitName || activity.facultyName || "Cấp Trường"}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="flex-1 space-y-1.5 text-small text-muted-foreground">
                      <p className="flex items-center gap-2">
                        <Clock className="size-4 shrink-0 text-primary" />
                        <span className="truncate">{formatDateTime(activity.startTime)}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin className="size-4 shrink-0 text-primary" />
                        <span className="truncate">{activity.locationName}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Users className="size-4 shrink-0 text-primary" />
                        <span>
                          {activity.registeredCount} / {activity.maxParticipants} chỗ
                          {activity.waitlistedCount > 0 ? ` (${activity.waitlistedCount} chờ)` : ""}
                        </span>
                      </p>
                    </CardContent>

                    <CardFooter className="border-t border-border pt-3">
                      <Button asChild className="w-full" size="sm">
                        <Link href={`/activities/${activity.id}`}>Xem chi tiết</Link>
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Trang trước
                </Button>
                <span className="text-small text-muted-foreground">
                  Trang {page} / {totalPages}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Trang sau
                </Button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
