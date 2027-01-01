"use client"

import * as React from "react"
import Link from "next/link"
import {
  Archive,
  Award,
  CalendarDays,
  Clock,
  MapPin,
  Search,
  Users,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { signalRClient } from "@/lib/signalr-client"
import {
  ACTIVITY_STATUS_LABELS,
  activityService,
  type ActivityStatus,
  type ActivitySummary,
} from "@/services/activity-service"
import { catalogService, type Faculty, type Semester } from "@/services/catalog-service"
import { PortalFooter } from "@/components/layout/portal-footer"
import { PortalHeader } from "@/components/layout/portal-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { SignedImage } from "@/components/ui/signed-image"
import { FilterField, FilterToggle, PageHead } from "@/components/ui/page-chrome"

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
  const { isAuthenticated } = useAuth()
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
  const [reloadTick, setReloadTick] = React.useState(0)

  React.useEffect(() => {
    if (!isAuthenticated) return
    const bump = () => setReloadTick((t) => t + 1)
    const offChanged = signalRClient.on("ActivitiesChanged", bump)
    const offSlots = signalRClient.on("ActivitySlotsUpdated", bump)
    const offCancelled = signalRClient.on("ActivityCancelled", bump)
    return () => {
      offChanged()
      offSlots()
      offCancelled()
    }
  }, [isAuthenticated])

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
  }, [isAuthenticated, tab, search, status, facultyId, semesterId, mandatoryFilter, sortBy, sortOrder, page, reloadTick])

  return (
    <div className="min-h-screen flex flex-col bg-frame text-foreground">
      <PortalHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 space-y-5">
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
            {/* DTHU Kit PageHead + FilterToggle tabs */}
            <PageHead
              title="Danh sách hoạt động CTXH"
              description={`Tổng cộng ${totalCount} hoạt động`}
              actions={
                <>
                  <FilterToggle
                    pressed={tab === "active"}
                    onClick={() => {
                      setTab("active")
                      setPage(1)
                    }}
                  >
                    <CalendarDays />
                    Hoạt động hiện hành
                  </FilterToggle>
                  <FilterToggle
                    pressed={tab === "archived"}
                    onClick={() => {
                      setTab("archived")
                      setPage(1)
                    }}
                  >
                    <Archive />
                    Kho lưu trữ
                  </FilterToggle>
                </>
              }
            />

            {/* DTHU Kit Filter Bar — Clean 2-tier layout, zero truncation */}
            <div className="rounded-lg border border-border bg-card p-3.5 shadow-sm space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1 min-w-0">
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

                <FilterField label="Sắp xếp" className="sm:w-72">
                  <select
                    aria-label="Sắp xếp"
                    value={`${sortBy}:${sortOrder}`}
                    onChange={(e) => {
                      const [col, dir] = e.target.value.split(":")
                      setSortBy(col)
                      setSortOrder(dir as "asc" | "desc")
                      setPage(1)
                    }}
                    className="h-full min-w-0 flex-1 bg-transparent px-2 text-small font-medium text-foreground outline-none"
                  >
                    <option value="startTime:desc">Ngày diễn ra (Mới nhất)</option>
                    <option value="startTime:asc">Ngày diễn ra (Sớm nhất)</option>
                    <option value="socialWorkDays:desc">Số ngày CTXH (Cao → Thấp)</option>
                    <option value="title:asc">Tên hoạt động (A → Z)</option>
                  </select>
                </FilterField>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {tab === "active" && (
                  <FilterField label="Trạng thái">
                    <select
                      aria-label="Lọc theo trạng thái"
                      value={status}
                      onChange={(e) => {
                        setStatus(e.target.value)
                        setPage(1)
                      }}
                      className="h-full min-w-0 flex-1 bg-transparent px-2 text-small font-medium text-foreground outline-none"
                    >
                      <option value="">Tất cả</option>
                      <option value="UPCOMING">Sắp mở</option>
                      <option value="REGISTRATION_OPEN">Đang mở đăng ký</option>
                      <option value="REGISTRATION_CLOSED">Đã đóng đăng ký</option>
                      <option value="IN_PROGRESS">Đang diễn ra</option>
                      <option value="ENDED">Đã kết thúc</option>
                    </select>
                  </FilterField>
                )}

                <FilterField label="Khoa">
                  <select
                    aria-label="Lọc theo Khoa"
                    value={facultyId}
                    onChange={(e) => {
                      setFacultyId(e.target.value)
                      setPage(1)
                    }}
                    className="h-full min-w-0 flex-1 bg-transparent px-2 text-small font-medium text-foreground outline-none"
                  >
                    <option value="">Tất cả</option>
                    {faculties.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </FilterField>

                <FilterField label="Học kỳ">
                  <select
                    aria-label="Lọc theo Học kỳ"
                    value={semesterId}
                    onChange={(e) => {
                      setSemesterId(e.target.value)
                      setPage(1)
                    }}
                    className="h-full min-w-0 flex-1 bg-transparent px-2 text-small font-medium text-foreground outline-none"
                  >
                    <option value="">Tất cả</option>
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </FilterField>

                <FilterField label="Hình thức">
                  <select
                    aria-label="Lọc bắt buộc"
                    value={mandatoryFilter}
                    onChange={(e) => {
                      setMandatoryFilter(e.target.value as "" | "true" | "false")
                      setPage(1)
                    }}
                    className="h-full min-w-0 flex-1 bg-transparent px-2 text-small font-medium text-foreground outline-none"
                  >
                    <option value="">Tất cả</option>
                    <option value="true">Bắt buộc</option>
                    <option value="false">Tự chọn</option>
                  </select>
                </FilterField>
              </div>
            </div>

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
                        <SignedImage
                          path={activity.coverImageUrl}
                          alt={activity.title}
                          className="h-full w-full object-cover"
                          fallback={
                            <div className="flex h-full w-full items-center justify-center bg-secondary text-caption font-medium text-muted-foreground">
                              {activity.categoryName || "Hoạt động CTXH"}
                            </div>
                          }
                        />
                      </div>
                    ) : (
                      <div className="flex h-11 w-full items-center justify-between border-b border-border bg-secondary px-4">
                        <span className="truncate text-caption font-semibold uppercase tracking-wide text-muted-foreground">
                          {activity.categoryName || "Hoạt động CTXH"}
                        </span>
                        <Award className="size-4 shrink-0 text-primary" />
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

      <PortalFooter />
    </div>
  )
}
