"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  Plus,
  ShieldCheck,
  UserX,
  XCircle,
} from "lucide-react"
import { ApiError } from "@/lib/api-client"
import { signalRClient } from "@/lib/signalr-client"
import { activityService, type ActivityWhitelistRule } from "@/services/activity-service"
import {
  REGISTRATION_STATUS_LABELS,
  registrationService,
  type RegistrationListItem,
} from "@/services/registration-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

type RegTab = "registered" | "separate" | "waitlist" | "cancel_pending"

function toLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toIsoOrNull(val: string | null | undefined): string | null {
  if (!val) return null
  const d = new Date(val)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export default function AdminActivityRegistrationsPage() {
  const params = useParams<{ id: string }>()
  const activityId = params?.id

  const [tab, setTab] = React.useState<RegTab>("registered")
  const [search, setSearch] = React.useState("")
  const [items, setItems] = React.useState<RegistrationListItem[]>([])
  const [totalCount, setTotalCount] = React.useState(0)
  const [loading, setLoading] = React.useState(true)
  const [reloadTick, setReloadTick] = React.useState(0)

  React.useEffect(() => {
    if (!activityId) return
    void signalRClient.joinActivityGroup(activityId)
    const bumpIfMatch = (payload?: { activityId?: string }) => {
      if (!payload?.activityId || payload.activityId === activityId) {
        setReloadTick((t) => t + 1)
      }
    }
    const offSlots = signalRClient.on<{ activityId?: string }>("ActivitySlotsUpdated", bumpIfMatch)
    const offCancelled = signalRClient.on<{ activityId?: string }>("ActivityCancelled", bumpIfMatch)
    return () => {
      offSlots()
      offCancelled()
      void signalRClient.leaveActivityGroup(activityId)
    }
  }, [activityId])
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [exporting, setExporting] = React.useState(false)

  const [whitelistOpen, setWhitelistOpen] = React.useState(false)
  const [whitelists, setWhitelists] = React.useState<ActivityWhitelistRule[]>([])
  const [savingWhitelists, setSavingWhitelists] = React.useState(false)

  React.useEffect(() => {
    if (!activityId) return
    let active = true

    const query =
      tab === "registered"
        ? { status: "REGISTERED", search: search.trim() || undefined, page: 1, pageSize: 50 }
        : tab === "separate"
          ? { registrationType: "WHITELIST_SEPARATE", search: search.trim() || undefined, page: 1, pageSize: 50 }
          : tab === "waitlist"
            ? { status: "WAITLISTED", search: search.trim() || undefined, page: 1, pageSize: 50 }
            : { status: "CANCEL_PENDING", search: search.trim() || undefined, page: 1, pageSize: 50 }

    registrationService
      .getRegistrations(activityId, query)
      .then((res) => {
        if (!active) return
        setItems(res.items)
        setTotalCount(res.totalCount)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof ApiError ? err.message : "Không thể tải danh sách đăng ký.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [activityId, tab, search, reloadTick])

  const openWhitelistPanel = async () => {
    if (!activityId) return
    setError(null)
    try {
      const rules = await registrationService.getWhitelists(activityId)
      setWhitelists(
        rules.map((r) => ({
          ...r,
          earlyAccessStartAt: toLocalDateTimeInput(r.earlyAccessStartAt),
        })),
      )
      setWhitelistOpen(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải cấu hình Whitelist.")
    }
  }

  const saveWhitelists = async () => {
    if (!activityId) return
    setSavingWhitelists(true)
    setError(null)
    setNotice(null)
    try {
      await registrationService.updateWhitelists(
        activityId,
        whitelists
          .filter((w) => w.targetValue.trim())
          .map((w) => ({
            ruleType: w.ruleType,
            targetValue: w.targetValue.trim(),
            earlyAccessStartAt: toIsoOrNull(w.earlyAccessStartAt),
            isSeparateQuota: w.isSeparateQuota,
            separateQuotaLimit: w.isSeparateQuota && w.separateQuotaLimit ? Number(w.separateQuotaLimit) : null,
          })),
      )
      setNotice("Đã lưu cấu hình Whitelist thành công.")
      setWhitelistOpen(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Lưu Whitelist thất bại.")
    } finally {
      setSavingWhitelists(false)
    }
  }

  const handleRemoveStudent = async (reg: RegistrationListItem) => {
    if (!activityId) return
    const reason = window.prompt(`Nhập lý do loại sinh viên ${reg.fullName} khỏi danh sách:`)
    if (!reason?.trim()) return
    setError(null)
    setNotice(null)
    try {
      await registrationService.removeStudent(activityId, reg.id, reason.trim())
      setNotice(`Đã loại sinh viên ${reg.fullName} khỏi danh sách.`)
      setReloadTick((t) => t + 1)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể loại sinh viên.")
    }
  }

  const handleReviewCancel = async (reg: RegistrationListItem, approved: boolean) => {
    if (!activityId) return
    const note = window.prompt(
      approved ? "Ghi chú duyệt đơn (không bắt buộc):" : "Nhập lý do từ chối đơn:",
      "",
    )
    if (note === null) return
    setError(null)
    setNotice(null)
    try {
      await registrationService.reviewCancelRequest(activityId, reg.id, approved, note.trim() || undefined)
      setNotice(approved ? "Đã duyệt đơn xin hủy / xin phép vắng." : "Đã từ chối đơn xin hủy / xin phép vắng.")
      setReloadTick((t) => t + 1)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Xử lý đơn thất bại.")
    }
  }

  const handleOpenEvidence = async (path: string) => {
    try {
      const { signedUrl } = await activityService.getSignedUrl(path)
      window.open(signedUrl, "_blank", "noopener,noreferrer")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể mở tệp minh chứng.")
    }
  }

  const handleExportExcel = async () => {
    if (!activityId) return
    setExporting(true)
    setError(null)
    try {
      await registrationService.downloadExportExcel(activityId)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xuất Excel thất bại.")
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/activities">
              <ArrowLeft />
              Quay lại Quản lý Hoạt động
            </Link>
          </Button>
          <h2 className="text-heading font-bold text-foreground">Quản lý Danh sách Đăng ký</h2>
          <p className="text-small text-muted-foreground">
            Theo dõi sinh viên đăng ký, suất riêng Whitelist, danh sách chờ FIFO, duyệt đơn xin hủy/vắng và xuất Excel.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => void openWhitelistPanel()}>
            <ShieldCheck />
            Cấu hình Whitelist
          </Button>
          <Button type="button" onClick={() => void handleExportExcel()} disabled={exporting}>
            <Download />
            {exporting ? "Đang xuất..." : "Xuất Excel (.xlsx)"}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Thông báo lỗi</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {notice && (
        <Alert>
          <AlertTitle>Thành công</AlertTitle>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      {/* Whitelist Config Panel */}
      {whitelistOpen && (
        <Card>
          <CardHeader>
            <CardTitle>Cấu hình Whitelist (Mở sớm / Suất riêng)</CardTitle>
            <CardDescription>
              Quản lý các quy tắc ưu tiên đăng ký theo Khóa (COHORT), Khoa (FACULTY), Vai trò (ROLE) hoặc Người dùng (USER).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setWhitelists((p) => [
                  ...p,
                  {
                    ruleType: "COHORT",
                    targetValue: "",
                    earlyAccessStartAt: "",
                    isSeparateQuota: false,
                    separateQuotaLimit: null,
                  },
                ])
              }
            >
              <Plus />
              Thêm quy tắc
            </Button>

            {whitelists.map((rule, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 rounded-md border border-border p-3 md:grid-cols-6">
                <select
                  value={rule.ruleType}
                  onChange={(e) =>
                    setWhitelists((p) => {
                      const next = [...p]
                      next[idx] = { ...next[idx], ruleType: e.target.value as ActivityWhitelistRule["ruleType"] }
                      return next
                    })
                  }
                  className="h-9 rounded-md border border-input bg-card px-2 text-small"
                >
                  <option value="COHORT">COHORT</option>
                  <option value="FACULTY">FACULTY</option>
                  <option value="ROLE">ROLE</option>
                  <option value="USER">USER</option>
                </select>
                <Input
                  value={rule.targetValue}
                  placeholder="Giá trị (vd: K23)"
                  onChange={(e) =>
                    setWhitelists((p) => {
                      const next = [...p]
                      next[idx] = { ...next[idx], targetValue: e.target.value }
                      return next
                    })
                  }
                />
                <Input
                  type="datetime-local"
                  value={rule.earlyAccessStartAt ?? ""}
                  onChange={(e) =>
                    setWhitelists((p) => {
                      const next = [...p]
                      next[idx] = { ...next[idx], earlyAccessStartAt: e.target.value }
                      return next
                    })
                  }
                />
                <label className="flex items-center gap-1.5 text-caption">
                  <input
                    type="checkbox"
                    checked={rule.isSeparateQuota}
                    onChange={(e) =>
                      setWhitelists((p) => {
                        const next = [...p]
                        next[idx] = { ...next[idx], isSeparateQuota: e.target.checked }
                        return next
                      })
                    }
                  />
                  Suất riêng
                </label>
                <Input
                  type="number"
                  min={1}
                  disabled={!rule.isSeparateQuota}
                  value={rule.separateQuotaLimit ?? ""}
                  placeholder="Giới hạn"
                  onChange={(e) =>
                    setWhitelists((p) => {
                      const next = [...p]
                      next[idx] = {
                        ...next[idx],
                        separateQuotaLimit: e.target.value ? Number(e.target.value) : null,
                      }
                      return next
                    })
                  }
                />
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => setWhitelists((p) => p.filter((_, i) => i !== idx))}
                >
                  Xóa
                </Button>
              </div>
            ))}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setWhitelistOpen(false)}>
                Đóng
              </Button>
              <Button type="button" onClick={() => void saveWhitelists()} disabled={savingWhitelists}>
                {savingWhitelists ? "Đang lưu..." : "Lưu Whitelist"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg border border-border bg-card p-1">
          <Button type="button" size="sm" variant={tab === "registered" ? "default" : "ghost"} onClick={() => setTab("registered")}>
            Đã đăng ký
          </Button>
          <Button type="button" size="sm" variant={tab === "separate" ? "default" : "ghost"} onClick={() => setTab("separate")}>
            Suất riêng (Whitelist)
          </Button>
          <Button type="button" size="sm" variant={tab === "waitlist" ? "default" : "ghost"} onClick={() => setTab("waitlist")}>
            Danh sách chờ
          </Button>
          <Button type="button" size="sm" variant={tab === "cancel_pending" ? "default" : "ghost"} onClick={() => setTab("cancel_pending")}>
            Chờ duyệt hủy / xin phép
          </Button>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-small text-muted-foreground">Tổng: {totalCount}</span>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm MSSV, họ tên, email..."
            className="w-60"
          />
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-small">
            <thead className="border-b border-border bg-muted/40 text-caption uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">MSSV / Họ tên</th>
                <th className="px-4 py-3">Lớp / Khoa</th>
                <th className="px-4 py-3">Loại</th>
                <th className="px-4 py-3">Trạng thái</th>
                {tab === "cancel_pending" && <th className="px-4 py-3">Lý do & Minh chứng</th>}
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    Đang tải danh sách đăng ký...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    Chưa có sinh viên nào trong mục này.
                  </td>
                </tr>
              ) : (
                items.map((reg) => (
                  <tr key={reg.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-foreground">{reg.fullName}</p>
                      <p className="text-caption text-muted-foreground">
                        {reg.studentCode || "—"} · {reg.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <p>{reg.className || "—"}</p>
                      <p className="text-caption">{reg.facultyName || "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{reg.registrationType}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={reg.status === "REGISTERED" ? "success" : reg.status === "CANCEL_PENDING" || reg.status === "WAITLISTED" ? "warning" : "secondary"}>
                        {REGISTRATION_STATUS_LABELS[reg.status] ?? reg.status}
                      </Badge>
                    </td>
                    {tab === "cancel_pending" && (
                      <td className="px-4 py-3 space-y-1">
                        <p className="text-small text-foreground">{reg.cancelReason || "—"}</p>
                        {reg.cancelEvidenceUrls.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {reg.cancelEvidenceUrls.map((path, i) => (
                              <Button
                                key={i}
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => void handleOpenEvidence(path)}
                              >
                                <ExternalLink className="size-3.5" />
                                Minh chứng {i + 1}
                              </Button>
                            ))}
                          </div>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {reg.status === "CANCEL_PENDING" ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => void handleReviewCancel(reg, true)}
                              title="Duyệt đơn"
                            >
                              <CheckCircle2 />
                              Duyệt
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => void handleReviewCancel(reg, false)}
                              title="Từ chối đơn"
                            >
                              <XCircle />
                              Từ chối
                            </Button>
                          </>
                        ) : (
                          reg.status !== "CANCELLED" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => void handleRemoveStudent(reg)}
                              title="Loại khỏi danh sách kèm lý do"
                            >
                              <UserX />
                              Loại SV
                            </Button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
