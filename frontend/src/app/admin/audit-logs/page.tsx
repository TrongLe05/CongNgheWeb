"use client"

import * as React from "react"
import { AlertTriangle, Eye, ScrollText, ShieldAlert } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { auditService, type AuditLogItem } from "@/services/audit-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DatePicker } from "@/components/ui/date-picker"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PageHead } from "@/components/ui/page-chrome"
import { Pagination } from "@/components/ui/pagination"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

function formatJsonPretty(raw: string | null): string {
  if (!raw) return "— (Không có dữ liệu)"
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}

function parseIsoDateOnly(value: string): Date | undefined {
  if (!value) return undefined
  const [y, m, d] = value.split("-").map(Number)
  if (!y || !m || !d) return undefined
  return new Date(y, m - 1, d)
}

function formatIsoDateOnly(date: Date | undefined): string {
  if (!date) return ""
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export default function AdminAuditLogsPage() {
  const { hasPermission } = useAuth()
  const [entityName, setEntityName] = React.useState("")
  const [action, setAction] = React.useState("")
  const [fromDate, setFromDate] = React.useState("")
  const [toDate, setToDate] = React.useState("")
  const [page, setPage] = React.useState(1)

  const [items, setItems] = React.useState<AuditLogItem[]>([])
  const [totalCount, setTotalCount] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [selectedLog, setSelectedLog] = React.useState<AuditLogItem | null>(null)

  const canViewAudit = hasPermission("audit.view")

  React.useEffect(() => {
    if (!canViewAudit) return
    let cancelled = false

    async function loadLogs() {
      setLoading(true)
      setError(null)
      try {
        const res = await auditService.getAuditLogs({
          entityName: entityName.trim() || undefined,
          action: action.trim() || undefined,
          fromUtc: fromDate ? new Date(`${fromDate}T00:00:00Z`).toISOString() : undefined,
          toUtc: toDate ? new Date(`${toDate}T23:59:59Z`).toISOString() : undefined,
          sortBy: "createdAt",
          sortOrder: "desc",
          page,
          pageSize: 20,
        })
        if (!cancelled) {
          setItems(res.items)
          setTotalCount(res.totalCount)
          setTotalPages(Math.max(1, res.totalPages))
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Không tải được nhật ký hệ thống.")
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadLogs()
    return () => {
      cancelled = true
    }
  }, [canViewAudit, entityName, action, fromDate, toDate, page])

  if (!canViewAudit) {
    return (
      <Card className="max-w-lg">
        <CardHeader>
          <Badge variant="destructive" className="w-fit">403 Forbidden</Badge>
          <h1 className="m-0 flex items-center gap-2 text-title font-bold text-foreground">
            <ShieldAlert className="size-5 shrink-0 text-destructive" aria-hidden />
            Không có quyền tra cứu Nhật ký hệ thống
          </h1>
          <CardDescription>
            Chức năng này yêu cầu quyền <code className="font-mono">audit.view</code>.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      <PageHead
        leading={<ScrollText className="size-5 shrink-0 text-primary" />}
        title="Nhật ký Hệ thống (Audit Logs)"
        description="Ghi nhận toàn bộ thao tác nhạy cảm (đã lọc sạch mật khẩu, OTP và token trước khi lưu)."
      />

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="audit-entity">Đối tượng (Entity)</Label>
              <Input
                id="audit-entity"
                value={entityName}
                onChange={(e) => {
                  setEntityName(e.target.value)
                  setPage(1)
                }}
                placeholder="VD: Activity, User, Role..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-action">Hành động (Action)</Label>
              <Input
                id="audit-action"
                value={action}
                onChange={(e) => {
                  setAction(e.target.value)
                  setPage(1)
                }}
                placeholder="VD: APPROVED, CREATED..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-from">Từ ngày (UTC)</Label>
              <DatePicker
                id="audit-from"
                aria-label="Từ ngày (UTC)"
                placeholder="Chọn từ ngày"
                value={parseIsoDateOnly(fromDate)}
                onChange={(d) => {
                  setFromDate(formatIsoDateOnly(d))
                  setPage(1)
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-to">Đến ngày (UTC)</Label>
              <DatePicker
                id="audit-to"
                aria-label="Đến ngày (UTC)"
                placeholder="Chọn đến ngày"
                value={parseIsoDateOnly(toDate)}
                onChange={(d) => {
                  setToDate(formatIsoDateOnly(d))
                  setPage(1)
                }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Lỗi tải nhật ký</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Danh sách sự kiện ({totalCount})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="space-y-2.5 py-2">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<ScrollText />}
              title="Không có bản ghi nhật ký phù hợp"
              description="Thử mở rộng khoảng thời gian hoặc xóa điều kiện lọc để tra cứu thêm."
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Thời gian</TableHead>
                    <TableHead>Người thao tác</TableHead>
                    <TableHead>Hành động</TableHead>
                    <TableHead>Đối tượng</TableHead>
                    <TableHead>IP</TableHead>
                    <TableHead className="text-right">Chi tiết</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString("vi-VN")}
                      </TableCell>
                      <TableCell className="font-medium">{log.actorName || log.actorId || "Hệ thống"}</TableCell>
                      <TableCell>
                        <Badge variant="info">{log.action}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {log.entityName}
                        {log.entityId ? ` #${log.entityId.slice(0, 8)}` : ""}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {log.ipAddress || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedLog(log)}
                        >
                          <Eye className="size-3.5" />
                          Xem diff
                        </Button>
                      </TableCell>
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

      {/* Detail Diff Dialog (DTHU Kit Dialog) */}
      <Dialog open={selectedLog !== null} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Chi tiết thay đổi: {selectedLog?.action}</DialogTitle>
            <DialogDescription>
              {selectedLog?.entityName} ({selectedLog?.entityId || "—"}) ·{" "}
              {selectedLog ? new Date(selectedLog.createdAt).toLocaleString("vi-VN") : ""}
            </DialogDescription>
          </DialogHeader>
          {selectedLog && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">Trước thay đổi (before_data)</p>
                <pre className="overflow-x-auto rounded-md border border-border bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
                  {formatJsonPretty(selectedLog.beforeData)}
                </pre>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">Sau thay đổi (after_data)</p>
                <pre className="overflow-x-auto rounded-md border border-border bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
                  {formatJsonPretty(selectedLog.afterData)}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
