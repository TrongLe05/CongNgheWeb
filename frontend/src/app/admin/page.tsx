"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangle,
  Award,
  BarChart3,
  CalendarCheck2,
  FileSpreadsheet,
  RefreshCw,
  ScrollText,
  TrendingUp,
  Users,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { catalogService, type Faculty, type Semester } from "@/services/catalog-service"
import { reportService, type DashboardReport } from "@/services/report-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { FilterField, PageHead } from "@/components/ui/page-chrome"
import { StatCard } from "@/components/ui/stat-card"

export default function AdminDashboardPage() {
  const { hasPermission } = useAuth()
  const [semesters, setSemesters] = React.useState<Semester[]>([])
  const [faculties, setFaculties] = React.useState<Faculty[]>([])
  const [selectedSemesterId, setSelectedSemesterId] = React.useState("")
  const [selectedFacultyId, setSelectedFacultyId] = React.useState("")
  const [dashboard, setDashboard] = React.useState<DashboardReport | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const canViewReports = hasPermission("reports.view")

  React.useEffect(() => {
    let cancelled = false
    async function loadFilters() {
      try {
        const [semRes, facRes] = await Promise.all([
          catalogService.getSemesters({ page: 1, pageSize: 50 }),
          catalogService.getFaculties({ page: 1, pageSize: 100 }),
        ])
        if (!cancelled) {
          setSemesters(semRes.items)
          setFaculties(facRes.items)
        }
      } catch {
        // Non-blocking catalog filter load
      }
    }
    void loadFilters()
    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    if (!canViewReports) return
    let cancelled = false

    async function fetchDashboard() {
      setLoading(true)
      setError(null)
      try {
        const data = await reportService.getDashboard({
          semesterId: selectedSemesterId || undefined,
          facultyId: selectedFacultyId || undefined,
        })
        if (!cancelled) {
          setDashboard(data)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Không tải được dữ liệu Dashboard.")
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void fetchDashboard()
    return () => {
      cancelled = true
    }
  }, [canViewReports, selectedSemesterId, selectedFacultyId])

  const completionPercent = React.useMemo(() => {
    if (!dashboard || dashboard.totalStudents === 0) return 0
    return Math.round((dashboard.studentsMetTargetCount / dashboard.totalStudents) * 1000) / 10
  }, [dashboard])

  const maxMonthlyActivities = React.useMemo(() => {
    if (!dashboard || dashboard.monthlyActivities.length === 0) return 1
    return Math.max(1, ...dashboard.monthlyActivities.map((m) => m.activityCount))
  }, [dashboard])

  const maxMonthlyParticipants = React.useMemo(() => {
    if (!dashboard || dashboard.monthlyActivities.length === 0) return 1
    return Math.max(1, ...dashboard.monthlyActivities.map((m) => m.participantCount))
  }, [dashboard])

  return (
    <div className="space-y-5">
      <PageHead
        title="Tổng quan Công tác Xã hội"
        description="Thống kê trực quan theo phạm vi quyền hạn (toàn trường, Khoa, hoặc hoạt động do BTC tạo)."
        actions={
          <>
            {hasPermission("reports.export") && (
              <Button asChild size="sm" variant="outline">
                <Link href="/admin/reports">
                  <FileSpreadsheet className="size-4" />
                  Xuất báo cáo Excel/PDF
                </Link>
              </Button>
            )}
            {hasPermission("audit.view") && (
              <Button asChild size="sm" variant="outline">
                <Link href="/admin/audit-logs">
                  <ScrollText className="size-4" />
                  Nhật ký hệ thống
                </Link>
              </Button>
            )}
          </>
        }
      />

      {/* DTHU Kit Filter Bar */}
      {canViewReports && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-border bg-card p-3 shadow-sm">
          <FilterField label="Học kỳ" className="w-full sm:w-64">
            <select
              id="dashboard-semester"
              aria-label="Học kỳ"
              value={selectedSemesterId}
              onChange={(e) => setSelectedSemesterId(e.target.value)}
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-small font-medium text-foreground outline-none"
            >
              <option value="">Tất cả học kỳ</option>
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.academicYear})
                </option>
              ))}
            </select>
          </FilterField>

          <FilterField label="Khoa" className="w-full sm:w-64">
            <select
              id="dashboard-faculty"
              aria-label="Khoa"
              value={selectedFacultyId}
              onChange={(e) => setSelectedFacultyId(e.target.value)}
              className="h-full min-w-0 flex-1 bg-transparent px-2 text-small font-medium text-foreground outline-none"
            >
              <option value="">Theo phạm vi mặc định</option>
              {faculties.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.code})
                </option>
              ))}
            </select>
          </FilterField>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            className="sm:ml-auto"
            onClick={() => {
              setSelectedSemesterId("")
              setSelectedFacultyId("")
            }}
          >
            <RefreshCw className="size-4" />
            Đặt lại bộ lọc
          </Button>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Không tải được thống kê</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* 4 DTHU Kit Flat StatCards (No Gradient) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Tổng số sinh viên"
          value={dashboard ? dashboard.totalStudents.toLocaleString("vi-VN") : "—"}
          description="Chỉ tính tài khoản STUDENT đang hoạt động"
          icon={<Users className="text-primary" />}
        />

        <StatCard
          label="Tổng hoạt động CTXH"
          value={dashboard ? dashboard.totalActivities.toLocaleString("vi-VN") : "—"}
          description="Hoạt động đã phê duyệt / triển khai"
          icon={<CalendarCheck2 className="text-primary" />}
        />

        <StatCard
          label="Tỷ lệ tham gia TB"
          value={dashboard ? `${dashboard.averageAttendanceRatePercent.toFixed(1)}%` : "—"}
          description="Hoàn thành trên tổng lượt đăng ký"
          icon={<TrendingUp className="text-primary" />}
          tone="primary"
        />

        <StatCard
          label="Đạt chuẩn ≥ 8.0 ngày"
          value={dashboard ? `${completionPercent.toFixed(1)}%` : "—"}
          description={
            dashboard
              ? `${dashboard.studentsMetTargetCount} đạt · ${dashboard.studentsBelowTargetCount} chưa đạt`
              : "Tích lũy toàn khóa"
          }
          icon={<Award className="text-success" />}
          tone="success"
        />
      </div>

      {/* Flat Charts (No Gradient) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="size-4 text-primary" />
              Hoạt động & Lượt tham gia theo tháng (UTC+7)
            </CardTitle>
            <CardDescription>Biểu đồ cột phẳng hiển thị số hoạt động và tổng lượt sinh viên tham gia.</CardDescription>
          </CardHeader>
          <CardContent>
            {!dashboard || dashboard.monthlyActivities.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Chưa có dữ liệu hoạt động trong bộ lọc hiện tại.
              </p>
            ) : (
              <div className="space-y-4">
                {dashboard.monthlyActivities.map((point) => {
                  const actWidth = Math.max(6, Math.round((point.activityCount / maxMonthlyActivities) * 100))
                  const partWidth = Math.max(6, Math.round((point.participantCount / maxMonthlyParticipants) * 100))
                  return (
                    <div key={point.month} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">{point.month}</span>
                        <span className="text-muted-foreground">
                          {point.activityCount} hoạt động · {point.participantCount} lượt tham gia
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2.5 w-full rounded-sm bg-muted overflow-hidden">
                          <div className="h-full bg-primary" style={{ width: `${actWidth}%` }} />
                        </div>
                        <div className="h-2 w-full rounded-sm bg-muted overflow-hidden">
                          <div className="h-full bg-dthu-gold" style={{ width: `${partWidth}%` }} />
                        </div>
                      </div>
                    </div>
                  )
                })}
                <div className="flex flex-wrap gap-4 pt-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-sm bg-primary" /> Số hoạt động
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-sm bg-dthu-gold" /> Lượt tham gia
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tỷ lệ hoàn thành 8.0 ngày CTXH</CardTitle>
            <CardDescription>So sánh sinh viên đạt chuẩn và chưa đạt chuẩn tích lũy toàn khóa.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Đạt ≥ 8.0 ngày</span>
                <Badge variant="success">{dashboard?.studentsMetTargetCount ?? 0} SV</Badge>
              </div>
              <div className="h-4 w-full rounded-sm bg-muted overflow-hidden">
                <div className="h-full bg-emerald-600" style={{ width: `${completionPercent}%` }} />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Chưa đạt &lt; 8.0 ngày</span>
                <Badge variant="warning">{dashboard?.studentsBelowTargetCount ?? 0} SV</Badge>
              </div>
              <div className="h-4 w-full rounded-sm bg-muted overflow-hidden">
                <div
                  className="h-full bg-amber-500"
                  style={{
                    width: `${!dashboard || dashboard.totalStudents === 0 ? 0 : Math.max(0, 100 - completionPercent)}%`,
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
