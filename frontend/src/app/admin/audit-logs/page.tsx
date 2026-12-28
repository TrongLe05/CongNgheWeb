"use client"

import * as React from "react"
import { AlertTriangle, Eye, ScrollText, ShieldAlert, X } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { auditService, type AuditLogItem } from "@/services/audit-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

function formatJsonPretty(raw: string | null): string {
  if (!raw) return "— (Không có dữ liệu)"
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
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
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="size-4 text-destructive" />
            Không có quyền tra cứu Nhật ký hệ thống
          </CardTitle>
          <CardDescription>
            Chức năng này yêu cầu quyền <code className="font-mono">audit.view</code>.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
          <ScrollText className="size-5 text-primary" />
          Nhật ký Hệ thống (Audit Logs)
        </h2>
        <p className="text-sm text-muted-foreground">
          Ghi nhận toàn bộ thao tác nhạy cảm (đã lọc sạch mật khẩu, OTP và token trước khi lưu).
        </p>
      </div>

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
              <Input
                id="audit-from"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value)
                  setPage(1)
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-to">Đến ngày (UTC)</Label>
              <Input
                id="audit-to"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value)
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
          <div className="overflow-x-auto">
            {loading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Đang tải nhật ký...</p>
            ) : items.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Không có bản ghi nhật ký phù hợp.</p>
            ) : (
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-4">Thời gian</th>
                    <th className="py-2 pr-4">Người thao tác</th>
                    <th className="py-2 pr-4">Hành động</th>
                    <th className="py-2 pr-4">Đối tượng</th>
                    <th className="py-2 pr-4">IP</th>
                    <th className="py-2 text-right">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((log) => (
                    <tr key={log.id} className="hover:bg-muted/40">
                      <td className="py-2.5 pr-4 text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString("vi-VN")}
                      </td>
                      <td className="py-2.5 pr-4 font-medium">{log.actorName || log.actorId || "Hệ thống"}</td>
                      <td className="py-2.5 pr-4">
                        <Badge variant="info">{log.action}</Badge>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs">
                        {log.entityName}
                        {log.entityId ? ` #${log.entityId.slice(0, 8)}` : ""}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-muted-foreground">
                        {log.ipAddress || "—"}
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedLog(log)}
                        >
                          <Eye className="size-3.5" />
                          Xem diff
                        </Button>
                      </td>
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

      {/* Detail Diff Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-3xl max-h-[85vh] overflow-y-auto bg-card">
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Chi tiết thay đổi: {selectedLog.action}
                </CardTitle>
                <CardDescription>
                  {selectedLog.entityName} ({selectedLog.entityId || "—"}) ·{" "}
                  {new Date(selectedLog.createdAt).toLocaleString("vi-VN")}
                </CardDescription>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setSelectedLog(null)}
                aria-label="Đóng"
              >
                <X className="size-4" />
              </Button>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">Trước thay đổi (before_data)</p>
                <pre className="rounded-md border border-border bg-muted p-3 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
                  {formatJsonPretty(selectedLog.beforeData)}
                </pre>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">Sau thay đổi (after_data)</p>
                <pre className="rounded-md border border-border bg-muted p-3 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
                  {formatJsonPretty(selectedLog.afterData)}
                </pre>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
