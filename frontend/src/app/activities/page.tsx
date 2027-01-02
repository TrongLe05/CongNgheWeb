"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRight,
  CalendarDays,
  Clock,
  LogIn,
  MapPin,
  RotateCcw,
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
import { ActivityCoverPlaceholder } from "@/components/activities/activity-cover-placeholder"
import { PortalFooter } from "@/components/layout/portal-footer"
import { PortalHeader } from "@/components/layout/portal-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { Input } from "@/components/ui/input"
import { Pagination } from "@/components/ui/pagination"
import { Progress } from "@/components/ui/progress"
import { ScrollTop } from "@/components/ui/scroll-top"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SignedImage } from "@/components/ui/signed-image"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

const ACTIVE_STATUSES = ["REGISTRATION_OPEN", "UPCOMING", "IN_PROGRESS"] as const
type ActiveStatusFilter = "ALL" | (typeof ACTIVE_STATUSES)[number]

const STATUS_SORT_PRIORITY: Record<string, number> = {
  REGISTRATION_OPEN: 0,
  IN_PROGRESS: 1,
  UPCOMING: 2,
}

const PAGE_SIZE = 12

function getStatusBadgeVariant(status: ActivityStatus): "success" | "info" | "default" | "secondary" {
  switch (status) {
    case "REGISTRATION_OPEN":
      return "success"
    case "IN_PROGRESS":
      return "info"
    case "UPCOMING":
      return "default"
    default:
      return "secondary"
  }
}

function formatDateTime(value: string | null) {
  if (!value) return "Chưa cập nhật"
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

function sortActivities(
  list: ActivitySummary[],
  sortBy: string,
  sortOrder: "asc" | "desc",
): ActivitySummary[] {
  const dir = sortOrder === "asc" ? 1 : -1
  return [...list].sort((a, b) => {
    if (sortBy === "priority") {
      const pa = STATUS_SORT_PRIORITY[a.status] ?? 9
      const pb = STATUS_SORT_PRIORITY[b.status] ?? 9
      if (pa !== pb) return pa - pb
      return new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    }
    if (sortBy === "socialWorkDays") {
      return (a.socialWorkDays - b.socialWorkDays) * dir
    }
    if (sortBy === "title") {
      return a.title.localeCompare(b.title, "vi") * dir
    }
    return (new Date(a.startTime).getTime() - new Date(b.startTime).getTime()) * dir
  })
}

const ActivityCard = React.memo(function ActivityCard({ activity }: { activity: ActivitySummary }) {
  const occupancyPct =
    activity.maxParticipants > 0
      ? Math.min(100, Math.round((activity.registeredCount / activity.maxParticipants) * 100))
      : 0
  const remaining = Math.max(0, activity.maxParticipants - activity.registeredCount)
  const isOpen = activity.status === "REGISTRATION_OPEN"

  return (
    <Card className="flex h-full flex-col overflow-hidden border-brand-blue/15 bg-brand-white transition-colors hover:border-brand-blue/40">
      <div className="h-40 w-full overflow-hidden border-b border-brand-blue/15 bg-brand-ice">
        {activity.coverImageUrl ? (
          <SignedImage
            path={activity.coverImageUrl}
            alt={activity.title}
            className="h-full w-full object-cover"
            fallback={<ActivityCoverPlaceholder categoryName={activity.categoryName} />}
          />
        ) : (
          <ActivityCoverPlaceholder categoryName={activity.categoryName} />
        )}
      </div>

      <CardHeader className="space-y-2 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={getStatusBadgeVariant(activity.status)}>
            {ACTIVITY_STATUS_LABELS[activity.status] ?? activity.status}
          </Badge>
          {activity.isMandatory && (
            <span className="inline-flex items-center rounded-full bg-brand-red px-2.5 py-[3px] text-label font-semibold text-brand-white">
              Bắt buộc
            </span>
          )}
          <span className="inline-flex items-center rounded-full bg-brand-ice px-2.5 py-[3px] text-label font-semibold text-brand-blue">
            {activity.socialWorkDays.toFixed(1)} ngày CTXH
          </span>
        </div>

        <CardTitle as="h2" className="line-clamp-2 min-h-[3.1rem] text-lead leading-normal text-brand-blue">
          {activity.title}
        </CardTitle>

        <CardDescription className="truncate leading-normal">
          {activity.organizerUnitName || activity.facultyName || "Cấp Trường"}
          {activity.semesterName ? ` · ${activity.semesterName}` : ""}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 space-y-2.5 text-small leading-relaxed text-muted-foreground">
        <p className="m-0 flex items-center gap-2 leading-relaxed">
          <Clock className="size-4 shrink-0 text-brand-sky" aria-hidden />
          <span className="truncate">{formatDateTime(activity.startTime)}</span>
        </p>
        <p className="m-0 flex items-center gap-2 leading-relaxed">
          <MapPin className="size-4 shrink-0 text-brand-sky" aria-hidden />
          <span className="truncate">{activity.locationName}</span>
        </p>

        <div className="space-y-1.5 pt-1.5">
          <div className="flex items-center justify-between text-caption leading-normal">
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <Users className="size-3.5 text-brand-blue" aria-hidden />
              {activity.registeredCount} / {activity.maxParticipants} chỗ
              {activity.waitlistedCount > 0 ? ` (${activity.waitlistedCount} chờ)` : ""}
            </span>
            <span className="font-mono font-semibold text-brand-blue">
              {remaining > 0 ? `Còn ${remaining}` : "Đủ chỗ"}
            </span>
          </div>
          <Progress value={occupancyPct} className="h-1.5 bg-brand-ice [&>div]:bg-brand-sky" />
        </div>
      </CardContent>

      <CardFooter className="border-t border-brand-blue/15 pt-3">
        <Button
          asChild
          className={
            isOpen
              ? "w-full border-brand-red bg-brand-red text-brand-white hover:border-brand-red-hover hover:bg-brand-red-hover"
              : "w-full border-brand-blue bg-brand-blue text-brand-white hover:border-brand-blue-dark hover:bg-brand-blue-dark"
          }
        >
          <Link href={`/activities/${activity.id}`}>
            {isOpen ? "Xem & Đăng ký ngay" : "Xem chi tiết"}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  )
})

export default function ActivitiesPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth()

  const [statusFilter, setStatusFilter] = React.useState<ActiveStatusFilter>("ALL")
  const [search, setSearch] = React.useState("")
  const deferredSearch = React.useDeferredValue(search)
  const [facultyId, setFacultyId] = React.useState("")
  const [semesterId, setSemesterId] = React.useState("")
  const [mandatoryFilter, setMandatoryFilter] = React.useState<"" | "true" | "false">("")
  const [sortOption, setSortOption] = React.useState("priority:asc")
  const [page, setPage] = React.useState(1)

  const [faculties, setFaculties] = React.useState<Faculty[]>([])
  const [semesters, setSemesters] = React.useState<Semester[]>([])
  const [allActiveItems, setAllActiveItems] = React.useState<ActivitySummary[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadTick, setReloadTick] = React.useState(0)

  const hasFilters = Boolean(
    statusFilter !== "ALL" || search.trim() || facultyId || semesterId || mandatoryFilter,
  )

  const resetFilters = React.useCallback(() => {
    setStatusFilter("ALL")
    setSearch("")
    setFacultyId("")
    setSemesterId("")
    setMandatoryFilter("")
    setPage(1)
  }, [])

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
    let active = true
    Promise.all([
      catalogService.getFaculties({ page: 1, pageSize: 100 }).catch(() => null),
      catalogService.getSemesters({ page: 1, pageSize: 100 }).catch(() => null),
    ]).then(([facRes, semRes]) => {
      if (!active) return
      if (facRes) setFaculties(facRes.items)
      if (semRes) setSemesters(semRes.items)
    })
    return () => {
      active = false
    }
  }, [isAuthenticated])

  React.useEffect(() => {
    if (!isAuthenticated) return
    let active = true

    const sharedParams = {
      search: deferredSearch.trim() || undefined,
      facultyId: facultyId || undefined,
      semesterId: semesterId || undefined,
      isMandatory: mandatoryFilter === "" ? undefined : mandatoryFilter === "true",
      page: 1,
      pageSize: 100,
    }

    // Fetch strictly the 3 active statuses in parallel so counts and filtering are always 100% accurate
    Promise.all(
      ACTIVE_STATUSES.map((st) => activityService.getActivities({ ...sharedParams, status: st })),
    )
      .then((results) => {
        if (!active) return
        const byId = new Map<string, ActivitySummary>()
        for (const res of results) {
          for (const item of res.items) {
            if (ACTIVE_STATUSES.includes(item.status as (typeof ACTIVE_STATUSES)[number])) {
              byId.set(item.id, item)
            }
          }
        }
        setAllActiveItems(Array.from(byId.values()))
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
  }, [isAuthenticated, deferredSearch, facultyId, semesterId, mandatoryFilter, reloadTick])

  const counts = React.useMemo(() => {
    let open = 0
    let upcoming = 0
    let inProgress = 0
    for (const item of allActiveItems) {
      if (item.status === "REGISTRATION_OPEN") open++
      else if (item.status === "UPCOMING") upcoming++
      else if (item.status === "IN_PROGRESS") inProgress++
    }
    return {
      ALL: allActiveItems.length,
      REGISTRATION_OPEN: open,
      UPCOMING: upcoming,
      IN_PROGRESS: inProgress,
    }
  }, [allActiveItems])

  const filteredAndSorted = React.useMemo(() => {
    const subset =
      statusFilter === "ALL"
        ? allActiveItems
        : allActiveItems.filter((item) => item.status === statusFilter)
    const [sortBy, sortOrder] = sortOption.split(":") as [string, "asc" | "desc"]
    return sortActivities(subset, sortBy, sortOrder)
  }, [allActiveItems, statusFilter, sortOption])

  const totalCount = filteredAndSorted.length
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)

  const pagedItems = React.useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredAndSorted.slice(start, start + PAGE_SIZE)
  }, [filteredAndSorted, safePage])

  const handlePageChange = React.useCallback((nextPage: number) => {
    setPage(nextPage)
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }, [])

  return (
    <div className="flex min-h-screen flex-col bg-brand-ice/35 text-foreground">
      <PortalHeader />

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <h1 className="sr-only">Hoạt động Công tác xã hội</h1>

        <div className="mx-auto w-full max-w-[1240px] space-y-6 px-4 py-6 sm:px-6">
          {!authLoading && !isAuthenticated ? (
            <Card className="border-brand-blue/15 bg-brand-white">
              <EmptyState
                icon={<LogIn />}
                title="Đăng nhập để xem lịch hoạt động CTXH"
                description="Sinh viên và cán bộ cần đăng nhập tài khoản DTHU để xem các hoạt động sắp mở, đang mở đăng ký và đang diễn ra."
                action={
                  <Button
                    asChild
                    className="border-brand-red bg-brand-red text-brand-white hover:border-brand-red-hover hover:bg-brand-red-hover"
                  >
                    <Link href="/login">
                      <LogIn aria-hidden />
                      Đăng nhập ngay
                    </Link>
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              {/* Unified Filter & Status Tab Card */}
              <div className="space-y-4 rounded-xl border border-brand-blue/15 bg-brand-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                  <Tabs
                    value={statusFilter}
                    onValueChange={(v) => {
                      setStatusFilter(v as ActiveStatusFilter)
                      setPage(1)
                    }}
                  >
                    <TabsList variant="contained" className="w-full flex-wrap justify-start sm:w-fit">
                      <TabsTrigger value="ALL">Tất cả ({counts.ALL})</TabsTrigger>
                      <TabsTrigger value="REGISTRATION_OPEN">
                        Đang mở đăng ký ({counts.REGISTRATION_OPEN})
                      </TabsTrigger>
                      <TabsTrigger value="UPCOMING">Sắp mở ({counts.UPCOMING})</TabsTrigger>
                      <TabsTrigger value="IN_PROGRESS">Đang diễn ra ({counts.IN_PROGRESS})</TabsTrigger>
                    </TabsList>
                  </Tabs>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-[220px] flex-1 sm:w-72 sm:flex-none">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand-sky"
                        aria-hidden
                      />
                      <Input
                        id="activities-search"
                        type="search"
                        aria-label="Tìm kiếm hoạt động theo tên, địa điểm hoặc đơn vị tổ chức"
                        value={search}
                        onChange={(e) => {
                          setSearch(e.target.value)
                          setPage(1)
                        }}
                        placeholder="Tìm tên hoạt động, địa điểm..."
                        className="pl-9"
                      />
                    </div>

                    {hasFilters && (
                      <Button type="button" variant="outline" onClick={resetFilters}>
                        <RotateCcw aria-hidden />
                        Đặt lại
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 border-t border-brand-ice pt-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <Select
                    value={facultyId || "__all__"}
                    onValueChange={(val) => {
                      setFacultyId(val === "__all__" ? "" : val)
                      setPage(1)
                    }}
                  >
                    <SelectTrigger aria-label="Lọc theo Khoa" label="Khoa" active={Boolean(facultyId)}>
                      <SelectValue placeholder="Tất cả" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">Tất cả Khoa</SelectItem>
                      {faculties.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={semesterId || "__all__"}
                    onValueChange={(val) => {
                      setSemesterId(val === "__all__" ? "" : val)
                      setPage(1)
                    }}
                  >
                    <SelectTrigger aria-label="Lọc theo Học kỳ" label="Học kỳ" active={Boolean(semesterId)}>
                      <SelectValue placeholder="Tất cả" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">Tất cả Học kỳ</SelectItem>
                      {semesters.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={mandatoryFilter || "__all__"}
                    onValueChange={(val) => {
                      setMandatoryFilter((val === "__all__" ? "" : val) as "" | "true" | "false")
                      setPage(1)
                    }}
                  >
                    <SelectTrigger aria-label="Lọc theo hình thức" label="Hình thức" active={Boolean(mandatoryFilter)}>
                      <SelectValue placeholder="Tất cả" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">Tất cả</SelectItem>
                      <SelectItem value="true">Bắt buộc</SelectItem>
                      <SelectItem value="false">Tự chọn</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select
                    value={sortOption}
                    onValueChange={(val) => {
                      setSortOption(val)
                      setPage(1)
                    }}
                  >
                    <SelectTrigger aria-label="Sắp xếp danh sách" label="Sắp xếp">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="priority:asc">Ưu tiên đang mở đăng ký</SelectItem>
                      <SelectItem value="startTime:asc">Ngày diễn ra (Sớm nhất)</SelectItem>
                      <SelectItem value="startTime:desc">Ngày diễn ra (Mới nhất)</SelectItem>
                      <SelectItem value="socialWorkDays:desc">Số ngày CTXH (Cao → Thấp)</SelectItem>
                      <SelectItem value="title:asc">Tên hoạt động (A → Z)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertTitle>Lỗi tải dữ liệu</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {authLoading || loading ? (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <Card key={n} className="flex min-h-[380px] flex-col justify-between overflow-hidden bg-brand-white p-4">
                      <div className="space-y-3">
                        <Skeleton className="h-36 w-full rounded-md" />
                        <div className="flex gap-2">
                          <Skeleton className="h-6 w-28 rounded-full" />
                          <Skeleton className="h-6 w-24 rounded-full" />
                        </div>
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-4 w-3/5" />
                      </div>
                      <Skeleton className="h-11 w-full" />
                    </Card>
                  ))}
                </div>
              ) : pagedItems.length === 0 ? (
                <Card className="border-brand-blue/15 bg-brand-white">
                  <EmptyState
                    icon={<CalendarDays />}
                    title="Không có hoạt động phù hợp"
                    description={
                      hasFilters
                        ? "Thử thay đổi trạng thái, từ khóa tìm kiếm hoặc đặt lại bộ lọc để xem thêm hoạt động khác."
                        : "Hiện chưa có hoạt động nào đang sắp mở, mở đăng ký hoặc đang diễn ra."
                    }
                    action={
                      hasFilters ? (
                        <Button type="button" variant="outline" onClick={resetFilters}>
                          <RotateCcw aria-hidden />
                          Đặt lại bộ lọc
                        </Button>
                      ) : undefined
                    }
                  />
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {pagedItems.map((activity) => (
                    <ActivityCard key={activity.id} activity={activity} />
                  ))}
                </div>
              )}

              {totalPages > 1 && (
                <div className="pt-2">
                  <Pagination page={safePage} pageCount={totalPages} onPageChange={handlePageChange} />
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <PortalFooter />
      <ScrollTop />
    </div>
  )
}
