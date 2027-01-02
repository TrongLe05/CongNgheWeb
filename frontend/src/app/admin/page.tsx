"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  RefreshCw,
  ScrollText,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { activityService, type ActivitySummary } from "@/services/activity-service"
import { catalogService, type Faculty, type Semester } from "@/services/catalog-service"
import { notificationService, type NotificationItem } from "@/services/notification-service"
import { reportService, type DashboardReport } from "@/services/report-service"
import {
  DashboardPage,
  DashboardWidget,
  type DashboardLayoutPreset,
  type DashboardLayoutState,
  type DashboardNotification,
  type DashboardScheduleEvent,
  type DashboardWeekDay,
  type StatCardProps,
} from "@/components/blocks/dashboard"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { PageHead } from "@/components/ui/page-chrome"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"

const LAYOUT_STORAGE_KEY = "ctxh_admin_dashboard_layout_v1"

const CTXH_DASHBOARD_LAYOUTS: DashboardLayoutPreset[] = [
  { id: "school", name: "Mẫu chuẩn DTHU", hidden: [], note: "Đầy đủ thống kê & lịch tuần" },
  { id: "compact", name: "Gọn nhẹ", hidden: ["pending", "week"], note: "Chỉ số & biểu đồ chính" },
  { id: "schedule", name: "Tập trung vận hành", hidden: ["chart"], note: "Ưu tiên lịch tuần & duyệt hoạt động" },
]

const WEEKDAY_LABELS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"] as const

function startOfWeekMonday(base: Date): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base)
  d.setDate(d.getDate() + days)
  return d
}

function toDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function formatDayMonth(d: Date): string {
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`
}

function formatTimeHHMM(value: string): string {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return "08:00"
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

function formatRelativeTime(value: string): string {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000)
  if (diffMin < 1) return "Vừa xong"
  if (diffMin < 60) return `${diffMin} phút trước`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr} giờ trước`
  return formatDayMonth(d)
}

function formatVietnameseToday(): string {
  return new Date().toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

function readSavedLayout(): DashboardLayoutState | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as DashboardLayoutState
    if (parsed?.zones?.main && parsed?.zones?.side && parsed?.zones?.top) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

interface FilterBarProps {
  semesters: Semester[]
  faculties: Faculty[]
  selectedSemesterId: string
  selectedFacultyId: string
  loading: boolean
  canExport: boolean
  canViewAudit: boolean
  onSemesterChange: (id: string) => void
  onFacultyChange: (id: string) => void
  onReset: () => void
  onRefresh: () => void
}

const DashboardFilterBar = React.memo(function DashboardFilterBar({
  semesters,
  faculties,
  selectedSemesterId,
  selectedFacultyId,
  loading,
  canExport,
  canViewAudit,
  onSemesterChange,
  onFacultyChange,
  onReset,
  onRefresh,
}: FilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-border bg-card p-3 shadow-sm">
      <div className="w-full sm:w-56">
        <Select
          value={selectedSemesterId || "__all__"}
          onValueChange={(v) => onSemesterChange(v === "__all__" ? "" : v)}
        >
          <SelectTrigger
            id="dashboard-semester"
            aria-label="Lọc theo học kỳ"
            label="Học kỳ"
            active={Boolean(selectedSemesterId)}
          >
            <SelectValue placeholder="Tất cả học kỳ" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Tất cả học kỳ</SelectItem>
            {semesters.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name} ({s.academicYear})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="w-full sm:w-56">
        <Select
          value={selectedFacultyId || "__all__"}
          onValueChange={(v) => onFacultyChange(v === "__all__" ? "" : v)}
        >
          <SelectTrigger
            id="dashboard-faculty"
            aria-label="Lọc theo Khoa"
            label="Khoa"
            active={Boolean(selectedFacultyId)}
          >
            <SelectValue placeholder="Theo phạm vi quyền" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">Theo phạm vi quyền</SelectItem>
            {faculties.map((f) => (
              <SelectItem key={f.id} value={f.id}>
                {f.name} ({f.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
        {(selectedSemesterId || selectedFacultyId) && (
          <Button type="button" variant="ghost" size="sm" disabled={loading} onClick={onReset}>
            Đặt lại
          </Button>
        )}
        <Button type="button" variant="outline" size="sm" disabled={loading} onClick={onRefresh}>
          <RefreshCw className={loading ? "animate-spin" : undefined} />
          Làm mới
        </Button>
        {canExport && (
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/reports">
              <FileSpreadsheet />
              Xuất báo cáo
            </Link>
          </Button>
        )}
        {canViewAudit && (
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/audit-logs">
              <ScrollText />
              Nhật ký
            </Link>
          </Button>
        )}
      </div>
    </div>
  )
})

const PendingActivitiesList = React.memo(function PendingActivitiesList({
  items,
  loading,
  onOpenManage,
}: {
  items: ActivitySummary[]
  loading: boolean
  onOpenManage: () => void
}) {
  if (loading) {
    return (
      <div className="space-y-2.5 pt-1">
        <Skeleton className="h-12 w-full rounded-lg" />
        <Skeleton className="h-12 w-full rounded-lg" />
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <ul className="m-0 list-none divide-y divide-border rounded-lg border border-border bg-secondary/40 p-0">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-small font-semibold text-foreground">{item.title}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5 text-primary" />
                  {new Date(item.startTime).toLocaleDateString("vi-VN")}
                </span>
                <span>·</span>
                <span>{item.organizerUnitName || item.facultyName || "Cấp Trường"}</span>
                <span>·</span>
                <span>{item.socialWorkDays.toFixed(1)} ngày CTXH</span>
              </p>
            </div>
            <Badge variant="warning">Chờ duyệt</Badge>
          </li>
        ))}
      </ul>
      <div className="flex justify-end pt-1">
        <Button type="button" size="sm" variant="outline" onClick={onOpenManage}>
          Mở danh sách duyệt
          <ArrowRight />
        </Button>
      </div>
    </div>
  )
})

const CompletionSummaryWidget = React.memo(function CompletionSummaryWidget({
  dashboard,
  completionPercent,
}: {
  dashboard: DashboardReport | null
  completionPercent: number
}) {
  const belowPercent =
    !dashboard || dashboard.totalStudents === 0 ? 0 : Math.max(0, Math.round((100 - completionPercent) * 10) / 10)

  return (
    <DashboardWidget
      title="Tiến độ hoàn thành 8.0 ngày CTXH toàn khóa"
      subtitle="Theo phạm vi lọc hiện tại"
      menuItems={[]}
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-border bg-secondary/40 p-3.5">
          <div className="flex items-center justify-between gap-2 text-small">
            <span className="flex items-center gap-1.5 font-semibold text-foreground">
              <CheckCircle2 className="size-4 text-success" />
              Đạt chuẩn ≥ 8.0 ngày
            </span>
            <Badge variant="success">
              {dashboard ? `${dashboard.studentsMetTargetCount.toLocaleString("vi-VN")} SV (${completionPercent.toFixed(1)}%)` : "—"}
            </Badge>
          </div>
          <Progress value={completionPercent} className="h-2.5 [&>div]:bg-success" />
        </div>

        <div className="space-y-2 rounded-lg border border-border bg-secondary/40 p-3.5">
          <div className="flex items-center justify-between gap-2 text-small">
            <span className="flex items-center gap-1.5 font-semibold text-foreground">
              <Award className="size-4 text-warning" />
              Chưa đạt &lt; 8.0 ngày
            </span>
            <Badge variant="warning">
              {dashboard ? `${dashboard.studentsBelowTargetCount.toLocaleString("vi-VN")} SV (${belowPercent.toFixed(1)}%)` : "—"}
            </Badge>
          </div>
          <Progress value={belowPercent} className="h-2.5 [&>div]:bg-warning" />
        </div>
      </div>
    </DashboardWidget>
  )
})

export default function AdminDashboardPage() {
  const router = useRouter()
  const { hasPermission } = useAuth()

  const [semesters, setSemesters] = React.useState<Semester[]>([])
  const [faculties, setFaculties] = React.useState<Faculty[]>([])
  const [selectedSemesterId, setSelectedSemesterId] = React.useState("")
  const [selectedFacultyId, setSelectedFacultyId] = React.useState("")

  const [dashboard, setDashboard] = React.useState<DashboardReport | null>(null)
  const [pendingActivities, setPendingActivities] = React.useState<ActivitySummary[]>([])
  const [pendingTotal, setPendingTotal] = React.useState(0)
  const [scheduledActivities, setScheduledActivities] = React.useState<ActivitySummary[]>([])
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([])

  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [weekOffset, setWeekOffset] = React.useState(0)
  const [reloadTick, setReloadTick] = React.useState(0)
  const [savedLayout] = React.useState<DashboardLayoutState | null>(() => readSavedLayout())
  const [layoutSavedNotice, setLayoutSavedNotice] = React.useState(false)

  const canViewReports = hasPermission("reports.view")
  const canExportReports = hasPermission("reports.export")
  const canViewAudit = hasPermission("audit.view")

  React.useEffect(() => {
    let cancelled = false
    Promise.all([
      catalogService.getSemesters({ page: 1, pageSize: 50 }).catch(() => null),
      catalogService.getFaculties({ page: 1, pageSize: 100 }).catch(() => null),
    ]).then(([semRes, facRes]) => {
      if (cancelled) return
      if (semRes) setSemesters(semRes.items)
      if (facRes) setFaculties(facRes.items)
    })
    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    let cancelled = false

    async function loadDashboardData() {
      setLoading(true)
      setError(null)
      try {
        const [dashResult, pendingResult, scheduleResult, notifResult] = await Promise.allSettled([
          canViewReports
            ? reportService.getDashboard({
                semesterId: selectedSemesterId || undefined,
                facultyId: selectedFacultyId || undefined,
              })
            : Promise.resolve(null),
          activityService.getActivities({
            status: "PENDING",
            semesterId: selectedSemesterId || undefined,
            facultyId: selectedFacultyId || undefined,
            page: 1,
            pageSize: 5,
          }),
          activityService.getActivities({
            semesterId: selectedSemesterId || undefined,
            facultyId: selectedFacultyId || undefined,
            sortBy: "startTime",
            sortOrder: "asc",
            page: 1,
            pageSize: 50,
          }),
          notificationService.getMyNotifications({ page: 1, pageSize: 6 }),
        ])

        if (cancelled) return

        if (dashResult.status === "fulfilled") {
          setDashboard(dashResult.value)
        } else if (canViewReports) {
          const err = dashResult.reason
          setError(err instanceof ApiError ? err.message : "Không tải được dữ liệu thống kê Dashboard.")
        }

        if (pendingResult.status === "fulfilled") {
          setPendingActivities(pendingResult.value.items)
          setPendingTotal(pendingResult.value.totalCount)
        }

        if (scheduleResult.status === "fulfilled") {
          setScheduledActivities(scheduleResult.value.items)
        }

        if (notifResult.status === "fulfilled") {
          setNotifications(notifResult.value.items)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadDashboardData()
    return () => {
      cancelled = true
    }
  }, [canViewReports, selectedSemesterId, selectedFacultyId, reloadTick])

  const completionPercent = React.useMemo(() => {
    if (!dashboard || dashboard.totalStudents === 0) return 0
    return Math.round((dashboard.studentsMetTargetCount / dashboard.totalStudents) * 1000) / 10
  }, [dashboard])

  const handleResetFilters = React.useCallback(() => {
    setSelectedSemesterId("")
    setSelectedFacultyId("")
  }, [])

  const handleRefresh = React.useCallback(() => {
    setReloadTick((t) => t + 1)
  }, [])

  const handleSaveLayout = React.useCallback((nextLayout: DashboardLayoutState) => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(nextLayout))
      } catch {
        // Ignore storage errors
      }
    }
    setLayoutSavedNotice(true)
    window.setTimeout(() => setLayoutSavedNotice(false), 2500)
  }, [])

  const handleReloadWidget = React.useCallback(() => {
    setReloadTick((t) => t + 1)
  }, [])

  const handleEventClick = React.useCallback(
    (ev: DashboardScheduleEvent) => {
      router.push(ev.href || `/activities/${ev.id}`)
    },
    [router],
  )

  const handleNotificationClick = React.useCallback(
    async (n: DashboardNotification) => {
      if (n.unread) {
        try {
          await notificationService.markAsRead(n.id)
          setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)))
        } catch {
          // Ignore transient error
        }
      }
    },
    [],
  )

  const handleOpenActivities = React.useCallback(() => {
    router.push("/admin/activities")
  }, [router])

  const stats = React.useMemo<StatCardProps[]>(
    () => [
      {
        label: "Tổng số sinh viên",
        value: dashboard ? dashboard.totalStudents.toLocaleString("vi-VN") : loading ? "…" : "—",
        unit: "SV",
        description: "Tài khoản sinh viên đang hoạt động",
        onClick: () => router.push("/admin/users"),
      },
      {
        label: "Tổng hoạt động CTXH",
        value: dashboard ? dashboard.totalActivities.toLocaleString("vi-VN") : loading ? "…" : "—",
        unit: "hoạt động",
        description: `${pendingTotal} hoạt động đang chờ duyệt`,
        onClick: () => router.push("/admin/activities"),
      },
      {
        label: "Tỷ lệ tham gia TB",
        value: dashboard ? `${dashboard.averageAttendanceRatePercent.toFixed(1)}%` : loading ? "…" : "—",
        description: "Hoàn thành trên tổng lượt đăng ký",
        onClick: () => router.push("/admin/reports"),
      },
      {
        label: "Đạt chuẩn ≥ 8.0 ngày",
        value: dashboard ? `${completionPercent.toFixed(1)}%` : loading ? "…" : "—",
        description: dashboard
          ? `${dashboard.studentsMetTargetCount} đạt · ${dashboard.studentsBelowTargetCount} chưa đạt`
          : "Tiến độ tích lũy toàn khóa",
        highlight: true,
        onClick: () => router.push("/admin/reports"),
      },
    ],
    [dashboard, loading, pendingTotal, completionPercent, router],
  )

  const chartData = React.useMemo(() => {
    const points = dashboard?.monthlyActivities ?? []
    return {
      title: "Hoạt động & Lượt tham gia theo tháng",
      subtitle: "UTC+7 · Di chuột để xem chi tiết từng tháng",
      labels: points.map((p) => p.month),
      series: [
        {
          id: "activities",
          label: "Số hoạt động",
          values: points.map((p) => p.activityCount),
          tone: "primary" as const,
        },
        {
          id: "participants",
          label: "Lượt tham gia",
          values: points.map((p) => p.participantCount),
          tone: "warning" as const,
        },
      ],
    }
  }, [dashboard])

  const { weekDays, weekRangeLabel, todayEvents, todayDateLabel } = React.useMemo(() => {
    const now = new Date()
    const todayKey = toDayKey(now)
    const weekStart = addDays(startOfWeekMonday(now), weekOffset * 7)
    const weekEnd = addDays(weekStart, 6)

    const groupedByDay = new Map<string, DashboardScheduleEvent[]>()
    for (const act of scheduledActivities) {
      if (act.status === "CANCELLED" || act.status === "REJECTED") continue
      const startDate = new Date(act.startTime)
      if (Number.isNaN(startDate.getTime())) continue
      const key = toDayKey(startDate)
      const list = groupedByDay.get(key) ?? []
      list.push({
        id: act.id,
        time: formatTimeHHMM(act.startTime),
        title: act.title,
        place: act.locationName,
        href: `/activities/${act.id}`,
      })
      groupedByDay.set(key, list)
    }

    const days: DashboardWeekDay[] = Array.from({ length: 7 }, (_, i) => {
      const current = addDays(weekStart, i)
      const key = toDayKey(current)
      return {
        id: key,
        label: WEEKDAY_LABELS[i]!,
        date: formatDayMonth(current),
        today: key === todayKey,
        past: key < todayKey,
        weekend: i >= 5,
        events: groupedByDay.get(key) ?? [],
      }
    })

    return {
      weekDays: days,
      weekRangeLabel: `${formatDayMonth(weekStart)} – ${formatDayMonth(weekEnd)}`,
      todayEvents: groupedByDay.get(todayKey) ?? [],
      todayDateLabel: formatDayMonth(now),
    }
  }, [scheduledActivities, weekOffset])

  const dashboardNotifications = React.useMemo<DashboardNotification[]>(
    () =>
      notifications.map((n) => ({
        id: n.id,
        title: n.title,
        sender: n.content || "Hệ thống CTXH",
        time: formatRelativeTime(n.createdAt),
        unread: !n.isRead,
      })),
    [notifications],
  )

  const pendingInfo = React.useMemo(
    () => ({
      title: "Hoạt động đang chờ duyệt",
      subtitle: pendingTotal > 0 ? `${pendingTotal} hoạt động cần phê duyệt` : "Đã xử lý toàn bộ",
      count: pendingTotal,
      emptyTitle: "Không có hoạt động chờ duyệt.",
      emptyHint: "Tất cả đề xuất hoạt động CTXH trong phạm vi của bạn đã được xử lý.",
      content:
        loading || pendingActivities.length > 0 ? (
          <PendingActivitiesList
            items={pendingActivities}
            loading={loading && pendingActivities.length === 0}
            onOpenManage={handleOpenActivities}
          />
        ) : undefined,
    }),
    [pendingTotal, pendingActivities, loading, handleOpenActivities],
  )

  const dateLabel = React.useMemo(() => formatVietnameseToday(), [])

  return (
    <div className="space-y-4">
      <PageHead
        title="Tổng quan Quản trị CTXH"
        description="Theo dõi chỉ số tích lũy 8.0 ngày Công tác xã hội, phê duyệt hoạt động và lịch triển khai theo tuần."
      />

      {canViewReports && (
        <DashboardFilterBar
          semesters={semesters}
          faculties={faculties}
          selectedSemesterId={selectedSemesterId}
          selectedFacultyId={selectedFacultyId}
          loading={loading}
          canExport={canExportReports}
          canViewAudit={canViewAudit}
          onSemesterChange={setSelectedSemesterId}
          onFacultyChange={setSelectedFacultyId}
          onReset={handleResetFilters}
          onRefresh={handleRefresh}
        />
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Không tải được thống kê</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {layoutSavedNotice && (
        <Alert variant="success">
          <CheckCircle2 className="size-4" />
          <AlertTitle>Đã lưu bố cục Dashboard</AlertTitle>
          <AlertDescription>Bố cục tùy chỉnh của bạn đã được lưu trên trình duyệt này.</AlertDescription>
        </Alert>
      )}

      <DashboardPage
        dateLabel={dateLabel}
        stats={stats}
        chart={chartData}
        pending={pendingInfo}
        week={{
          title: "Lịch hoạt động CTXH trong tuần",
          rangeLabel: weekRangeLabel,
          days: weekDays,
          leaders: [{ id: "all", name: "Chương trình Công tác xã hội", role: "Theo lịch triển khai thực tế" }],
          emptyText: "Tuần này chưa có hoạt động CTXH nào được lên lịch.",
        }}
        today={{
          title: "Hoạt động hôm nay",
          dateLabel: todayDateLabel,
          events: todayEvents,
          emptyText: "Hôm nay không có hoạt động CTXH nào diễn ra.",
        }}
        notifications={dashboardNotifications}
        onNotificationClick={(n) => void handleNotificationClick(n)}
        onEventClick={handleEventClick}
        layouts={CTXH_DASHBOARD_LAYOUTS}
        initialLayoutState={savedLayout}
        onSaveLayout={handleSaveLayout}
        onWeekPrev={() => setWeekOffset((w) => w - 1)}
        onWeekNext={() => setWeekOffset((w) => w + 1)}
        onReloadWidget={handleReloadWidget}
      />

      {canViewReports && (
        <CompletionSummaryWidget dashboard={dashboard} completionPercent={completionPercent} />
      )}
    </div>
  )
}
