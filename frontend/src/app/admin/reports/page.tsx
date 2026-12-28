"use client"

import * as React from "react"
import { AlertTriangle, Download, FileSpreadsheet, FileText, Search } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { catalogService, type ClassRoom, type Faculty, type Semester } from "@/services/catalog-service"
import { reportService, type SocialWorkStudentRow } from "@/services/report-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function AdminReportsPage() {
  const { hasPermission } = useAuth()
  const [semesters, setSemesters] = React.useState<Semester[]>([])
  const [faculties, setFaculties] = React.useState<Faculty[]>([])
  const [classes, setClasses] = React.useState<ClassRoom[]>([])

  const [semesterId, setSemesterId] = React.useState("")
  const [facultyId, setFacultyId] = React.useState("")
  const [classId, setClassId] = React.useState("")
  const [completionStatus, setCompletionStatus] = React.useState<"ALL" | "COMPLETED" | "INCOMPLETE">("ALL")
  const [search, setSearch] = React.useState("")
  const [page, setPage] = React.useState(1)

  const [rows, setRows] = React.useState<SocialWorkStudentRow[]>([])
  const [totalCount, setTotalCount] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)
  const [loading, setLoading] = React.useState(false)
  const [exporting, setExporting] = React.useState<"xlsx" | "pdf" | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false
    async function loadCatalogs() {
      try {
        const [semRes, facRes, clsRes] = await Promise.all([
          catalogService.getSemesters({ page: 1, pageSize: 50 }),
          catalogService.getFaculties({ page: 1, pageSize: 100 }),
          catalogService.getClasses({ page: 1, pageSize: 200 }),
        ])
        if (!cancelled) {
          setSemesters(semRes.items)
          setFaculties(facRes.items)
          setClasses(clsRes.items)
        }
      } catch {
        // Non-blocking
      }
    }
    void loadCatalogs()
    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    let cancelled = false
    async function loadReport() {
      setLoading(true)
      setError(null)
      try {
        const res = await reportService.getSocialWorkReport({
          semesterId: semesterId || undefined,
          facultyId: facultyId || undefined,
          classId: classId || undefined,
          completionStatus,
          search: search.trim() || undefined,
          page,
          pageSize: 20,
        })
        if (!cancelled) {
          setRows(res.items)
          setTotalCount(res.totalCount)
          setTotalPages(Math.max(1, res.totalPages))
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Không tải được bảng tổng hợp báo cáo.")
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    void loadReport()
    return () => {
      cancelled = true
    }
  }, [semesterId, facultyId, classId, completionStatus, search, page])

  const filteredClasses = React.useMemo(() => {
    if (!facultyId) return classes
    return classes.filter((c) => c.facultyId === facultyId)
  }, [classes, facultyId])

  const handleExport = async (format: "xlsx" | "pdf") => {
    setError(null)
    setExporting(format)
    try {
      await reportService.downloadSocialWorkExport({
        format,
        semesterId: semesterId || undefined,
        facultyId: facultyId || undefined,
        classId: classId || undefined,
        completionStatus,
      })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Xuất tệp báo cáo thất bại.")
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Báo cáo Tổng hợp Ngày CTXH</h2>
          <p className="text-sm text-muted-foreground">
            Hiển thị đầy đủ sinh viên đang học (bao gồm cả SV 0.0 ngày), tách rõ số ngày học kỳ và tích lũy toàn khóa.
          </p>
        </div>

        {hasPermission("reports.export") && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={exporting !== null}
              onClick={() => void handleExport("xlsx")}
            >
              <FileSpreadsheet className="size-4" />
              {exporting === "xlsx" ? "Đang xuất Excel..." : "Xuất Excel (.xlsx)"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={exporting !== null}
              onClick={() => void handleExport("pdf")}
            >
              <FileText className="size-4" />
              {exporting === "pdf" ? "Đang xuất PDF..." : "Xuất PDF (.pdf)"}
            </Button>
          </div>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label htmlFor="rep-semester">Học kỳ</Label>
              <select
                id="rep-semester"
                value={semesterId}
                onChange={(e) => {
                  setSemesterId(e.target.value)
                  setPage(1)
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Tất cả học kỳ</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.academicYear})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-faculty">Khoa</Label>
              <select
                id="rep-faculty"
                value={facultyId}
                onChange={(e) => {
                  setFacultyId(e.target.value)
                  setClassId("")
                  setPage(1)
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Tất cả trong phạm vi</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-class">Lớp</Label>
              <select
                id="rep-class"
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value)
                  setPage(1)
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Tất cả lớp</option>
                {filteredClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-status">Trạng thái (≥ 8.0 ngày)</Label>
              <select
                id="rep-status"
                value={completionStatus}
                onChange={(e) => {
                  setCompletionStatus(e.target.value as "ALL" | "COMPLETED" | "INCOMPLETE")
                  setPage(1)
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ALL">Tất cả</option>
                <option value="COMPLETED">Đạt ≥ 8.0 ngày</option>
                <option value="INCOMPLETE">Chưa đạt &lt; 8.0 ngày</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-search">Tìm kiếm</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                <Input
                  id="rep-search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setPage(1)
                  }}
                  placeholder="MSSV hoặc họ tên..."
                  className="pl-8"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Thông báo lỗi</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Preview Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Bảng xem trước ({totalCount} sinh viên)</CardTitle>
            <CardDescription>Dữ liệu tổng hợp trực tiếp qua Dapper trên PostgreSQL.</CardDescription>
          </div>
          {exporting && (
            <Badge variant="info">
              <Download className="size-3.5 mr-1" /> Đang tạo tệp...
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            {loading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Đang tải dữ liệu báo cáo...</p>
            ) : rows.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Không có sinh viên phù hợp bộ lọc.</p>
            ) : (
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-4">MSSV</th>
                    <th className="py-2 pr-4">Họ và tên</th>
                    <th className="py-2 pr-4">Lớp</th>
                    <th className="py-2 pr-4">Khoa</th>
                    <th className="py-2 pr-4 text-right">Học kỳ</th>
                    <th className="py-2 pr-4 text-right">Tích lũy</th>
                    <th className="py-2 pr-4">Trạng thái</th>
                    <th className="py-2 text-right">Cảnh báo vắng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row) => (
                    <tr key={row.userId}>
                      <td className="py-2.5 pr-4 font-mono text-xs">{row.studentCode || "—"}</td>
                      <td className="py-2.5 pr-4 font-medium">{row.fullName}</td>
                      <td className="py-2.5 pr-4">{row.className || "—"}</td>
                      <td className="py-2.5 pr-4">{row.facultyName || "—"}</td>
                      <td className="py-2.5 pr-4 text-right font-mono">{row.semesterDays.toFixed(1)}</td>
                      <td className="py-2.5 pr-4 text-right font-mono font-semibold">
                        {row.cumulativeTotalDays.toFixed(1)} / {row.targetDays.toFixed(1)}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge variant={row.isCompleted ? "success" : "warning"}>
                          {row.isCompleted ? "Đạt" : "Chưa đạt"}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right">{row.absentWarningCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
            <span>
              Trang {page} / {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Sau
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
