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
import { EmptyState } from "@/components/ui/empty-state"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { PageHead } from "@/components/ui/page-chrome"
import { Pagination } from "@/components/ui/pagination"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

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
    <div className="space-y-5">
      <PageHead
        title="Báo cáo Tổng hợp Ngày CTXH"
        description="Hiển thị đầy đủ sinh viên đang học (bao gồm cả SV 0.0 ngày), tách rõ số ngày học kỳ và tích lũy toàn khóa."
        actions={
          hasPermission("reports.export") ? (
            <>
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
            </>
          ) : undefined
        }
      />

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label htmlFor="rep-semester">Học kỳ</Label>
              <NativeSelect
                id="rep-semester"
                value={semesterId}
                onChange={(e) => {
                  setSemesterId(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Tất cả học kỳ</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.academicYear})
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-faculty">Khoa</Label>
              <NativeSelect
                id="rep-faculty"
                value={facultyId}
                onChange={(e) => {
                  setFacultyId(e.target.value)
                  setClassId("")
                  setPage(1)
                }}
              >
                <option value="">Tất cả trong phạm vi</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-class">Lớp</Label>
              <NativeSelect
                id="rep-class"
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">Tất cả lớp</option>
                {filteredClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-status">Trạng thái (≥ 8.0 ngày)</Label>
              <NativeSelect
                id="rep-status"
                value={completionStatus}
                onChange={(e) => {
                  setCompletionStatus(e.target.value as "ALL" | "COMPLETED" | "INCOMPLETE")
                  setPage(1)
                }}
              >
                <option value="ALL">Tất cả</option>
                <option value="COMPLETED">Đạt ≥ 8.0 ngày</option>
                <option value="INCOMPLETE">Chưa đạt &lt; 8.0 ngày</option>
              </NativeSelect>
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
            <CardDescription>Tổng hợp số ngày Công tác Xã hội tích lũy của sinh viên theo bộ lọc.</CardDescription>
          </div>
          {exporting && (
            <Badge variant="info">
              <Download className="size-3.5 mr-1" /> Đang tạo tệp...
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="space-y-2.5 py-2">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<FileSpreadsheet />}
              title="Không có sinh viên phù hợp bộ lọc"
              description="Thử thay đổi học kỳ, Khoa, lớp hoặc từ khóa tìm kiếm để xem dữ liệu báo cáo."
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>MSSV</TableHead>
                    <TableHead>Họ và tên</TableHead>
                    <TableHead>Lớp</TableHead>
                    <TableHead>Khoa</TableHead>
                    <TableHead className="text-right">Học kỳ</TableHead>
                    <TableHead className="text-right">Tích lũy</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Cảnh báo vắng</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.userId}>
                      <TableCell className="font-mono text-xs">{row.studentCode || "—"}</TableCell>
                      <TableCell className="font-medium">{row.fullName}</TableCell>
                      <TableCell>{row.className || "—"}</TableCell>
                      <TableCell>{row.facultyName || "—"}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{row.semesterDays.toFixed(1)}</TableCell>
                      <TableCell className="text-right font-mono font-semibold tabular-nums">
                        {row.cumulativeTotalDays.toFixed(1)} / {row.targetDays.toFixed(1)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.isCompleted ? "success" : "warning"}>
                          {row.isCompleted ? "Đạt" : "Chưa đạt"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{row.absentWarningCount}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
              <span>
                Trang {page} / {totalPages}
              </span>
              <Pagination page={page} pageCount={totalPages} onPageChange={setPage} />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
