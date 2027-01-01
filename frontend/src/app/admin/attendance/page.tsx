"use client"

import * as React from "react"
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  MapPin,
  Play,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Square,
  UserCheck,
  XCircle,
} from "lucide-react"
import { ApiError } from "@/lib/api-client"
import { signalRClient } from "@/lib/signalr-client"
import { activityService, type ActivitySummary } from "@/services/activity-service"
import {
  attendanceService,
  type AttendanceAppealDto,
  type AttendanceRecordDto,
  type AttendanceSessionDto,
  type CloseAttendanceSessionResponse,
} from "@/services/attendance-service"
import { MapPicker } from "@/components/maps/map-picker"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHead } from "@/components/ui/page-chrome"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

type ActiveTab = "control" | "auto_fallback" | "anomalies" | "appeals" | "records"

export default function AdminAttendancePage() {
  const [activities, setActivities] = React.useState<ActivitySummary[]>([])
  const [activityId, setActivityId] = React.useState("")
  const [selectedActivity, setSelectedActivity] = React.useState<{
    latitude: number
    longitude: number
    geofenceRadiusMeters: number
    locationName: string
  } | null>(null)
  const [expandedMapRecordId, setExpandedMapRecordId] = React.useState<string | null>(null)
  const [activeTab, setActiveTab] = React.useState<ActiveTab>("control")
  const [durationMinutes, setDurationMinutes] = React.useState(20)

  const [sessions, setSessions] = React.useState<AttendanceSessionDto[]>([])
  const [records, setRecords] = React.useState<AttendanceRecordDto[]>([])
  const [anomalies, setAnomalies] = React.useState<AttendanceRecordDto[]>([])
  const [appeals, setAppeals] = React.useState<AttendanceAppealDto[]>([])

  const [manualUserIdsText, setManualUserIdsText] = React.useState("")
  const [approveAutoIdsText, setApproveAutoIdsText] = React.useState("")
  const [searchTerm, setSearchTerm] = React.useState("")
  const [reviewNotes, setReviewNotes] = React.useState<Record<string, string>>({})

  const [loading, setLoading] = React.useState(false)
  const [banner, setBanner] = React.useState<{ type: "success" | "error"; text: string } | null>(null)
  const [lastCloseResult, setLastCloseResult] = React.useState<CloseAttendanceSessionResponse | null>(null)

  React.useEffect(() => {
    let cancelled = false
    activityService
      .getActivities({ page: 1, pageSize: 100, sortBy: "startTime", sortOrder: "desc" })
      .then((res) => {
        if (!cancelled) setActivities(res.items)
      })
      .catch(() => {
        // Non-blocking dropdown load; admin can still paste UUID manually
      })
    return () => {
      cancelled = true
    }
  }, [])

  const loadActivityData = React.useCallback(async (targetId: string) => {
    const trimmed = targetId.trim()
    if (!trimmed) return
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(trimmed)) {
      setBanner({
        type: "error",
        text: "Mã hoạt động không đúng định dạng UUID (ví dụ: 84d02ebf-398b-4775-92d0-5d7715d8197e).",
      })
      return
    }
    setLoading(true)
    setBanner(null)
    try {
      const [activityDetail, sessionsRes, recordsRes, anomaliesRes, appealsRes] = await Promise.all([
        activityService.getById(trimmed).catch(() => null),
        attendanceService.getSessions(trimmed),
        attendanceService.getRecords(trimmed, { search: searchTerm || undefined, page: 1, pageSize: 50 }),
        attendanceService.getAnomalies(trimmed, { search: searchTerm || undefined, page: 1, pageSize: 50 }),
        attendanceService.getAppeals(trimmed, { search: searchTerm || undefined, page: 1, pageSize: 50 }),
      ])
      if (activityDetail) {
        setSelectedActivity({
          latitude: activityDetail.latitude,
          longitude: activityDetail.longitude,
          geofenceRadiusMeters: activityDetail.geofenceRadiusMeters,
          locationName: activityDetail.locationName,
        })
      }
      setSessions(sessionsRes)
      setRecords(recordsRes.items)
      setAnomalies(anomaliesRes.items)
      setAppeals(appealsRes.items)
      setExpandedMapRecordId((prev) =>
        prev && anomaliesRes.items.some((a) => a.recordId === prev)
          ? prev
          : anomaliesRes.items.find((a) => a.latitude !== null && a.longitude !== null)?.recordId ?? null,
      )
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof ApiError ? err.message : "Không tải được dữ liệu điểm danh của hoạt động.",
      })
    } finally {
      setLoading(false)
    }
  }, [searchTerm])

  React.useEffect(() => {
    const trimmed = activityId.trim()
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(trimmed)) return

    void signalRClient.joinActivityGroup(trimmed)
    const refreshIfMatch = (payload?: { activityId?: string }) => {
      if (!payload?.activityId || payload.activityId === trimmed) {
        void loadActivityData(trimmed)
      }
    }

    const offOpened = signalRClient.on<{ activityId?: string }>("AttendanceSessionOpened", refreshIfMatch)
    const offClosed = signalRClient.on<{ activityId?: string }>("AttendanceSessionClosed", refreshIfMatch)
    const offUpdated = signalRClient.on<{ activityId?: string }>("AttendanceUpdated", refreshIfMatch)

    return () => {
      offOpened()
      offClosed()
      offUpdated()
      void signalRClient.leaveActivityGroup(trimmed)
    }
  }, [activityId, loadActivityData])

  const handleOpenSession = async (sessionType: "MAIN_ATTENDANCE" | "QR") => {
    if (!activityId.trim()) return
    setBanner(null)
    try {
      const created = await attendanceService.openSession(activityId.trim(), {
        sessionType,
        durationMinutes,
      })
      setBanner({
        type: "success",
        text:
          sessionType === "QR"
            ? `Đã mở phiên QR dự phòng. Mã QR: ${created.qrToken ?? "—"}`
            : "Đã mở phiên điểm danh chính và phát tín hiệu SignalR tới sinh viên.",
      })
      await loadActivityData(activityId)
    } catch (err) {
      setBanner({ type: "error", text: err instanceof ApiError ? err.message : "Mở phiên thất bại." })
    }
  }

  const handleCloseSession = async (sessionId: string) => {
    setBanner(null)
    try {
      const res = await attendanceService.closeSession(sessionId)
      setLastCloseResult(res)
      setBanner({
        type: "success",
        text: `Đã đóng phiên và chạy lại phân tích cụm GPS: ${res.validCount} hợp lệ, ${res.anomalyCount} bất thường.`,
      })
      await loadActivityData(activityId)
    } catch (err) {
      setBanner({ type: "error", text: err instanceof ApiError ? err.message : "Đóng phiên thất bại." })
    }
  }

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activityId.trim()) return
    const ids = manualUserIdsText
      .split(/[\s,;]+/)
      .map((x) => x.trim())
      .filter(Boolean)
    if (ids.length === 0) return

    setBanner(null)
    try {
      const res = await attendanceService.recordManual(activityId.trim(), ids)
      setBanner({
        type: "success",
        text: `Điểm danh thủ công thành công: ${res.markedCount} mới, ${res.skippedCount} đã có.`,
      })
      setManualUserIdsText("")
      await loadActivityData(activityId)
    } catch (err) {
      setBanner({ type: "error", text: err instanceof ApiError ? err.message : "Điểm danh thủ công thất bại." })
    }
  }

  const handleApproveAutoFallback = async (sessionId: string) => {
    const ids = approveAutoIdsText
      .split(/[\s,;]+/)
      .map((x) => x.trim())
      .filter(Boolean)
    if (ids.length === 0) {
      setBanner({ type: "error", text: "Vui lòng nhập danh sách UserId cần duyệt chốt." })
      return
    }
    setBanner(null)
    try {
      const res = await attendanceService.approveAutoFallback(sessionId, ids)
      setBanner({
        type: "success",
        text: `Đã duyệt chốt phiên AUTO_FALLBACK: ${res.approvedCount} SV được duyệt, cộng ngày cho ${res.creditedCount} SV.`,
      })
      setApproveAutoIdsText("")
      await loadActivityData(activityId)
    } catch (err) {
      setBanner({ type: "error", text: err instanceof ApiError ? err.message : "Duyệt phiên tự động thất bại." })
    }
  }

  const handleReviewRecord = async (recordId: string, approved: boolean) => {
    setBanner(null)
    try {
      await attendanceService.reviewRecord(recordId, approved, reviewNotes[recordId])
      setBanner({
        type: "success",
        text: approved ? "Đã duyệt bản ghi điểm danh hợp lệ." : "Đã từ chối bản ghi điểm danh.",
      })
      await loadActivityData(activityId)
    } catch (err) {
      setBanner({ type: "error", text: err instanceof ApiError ? err.message : "Xử lý bản ghi thất bại." })
    }
  }

  const handleReviewAppeal = async (appealId: string, approved: boolean) => {
    setBanner(null)
    try {
      await attendanceService.reviewAppeal(appealId, approved, reviewNotes[appealId])
      setBanner({
        type: "success",
        text: approved
          ? "Đã duyệt khiếu nại, thu hồi cảnh báo vắng mặt (nếu có) và cộng ngày CTXH."
          : "Đã từ chối đơn khiếu nại.",
      })
      await loadActivityData(activityId)
    } catch (err) {
      setBanner({ type: "error", text: err instanceof ApiError ? err.message : "Xử lý khiếu nại thất bại." })
    }
  }

  const handleOpenEvidenceSignedUrl = async (path: string) => {
    try {
      const { signedUrl } = await attendanceService.getSignedUrl(path)
      window.open(signedUrl, "_blank", "noopener,noreferrer")
    } catch (err) {
      setBanner({ type: "error", text: err instanceof ApiError ? err.message : "Không tạo được Signed URL minh chứng." })
    }
  }

  const autoFallbackSessions = sessions.filter(
    (s) => s.sessionType === "AUTO_FALLBACK" && s.requiresOrganizerApproval,
  )

  return (
    <div className="space-y-5">
      <PageHead
        title="Quản lý Điểm danh GPS & Khiếu nại"
        description="Mở/đóng phiên điểm danh thời gian thực, duyệt phiên AUTO_FALLBACK, xử lý ca bất thường >100m và khiếu nại minh chứng."
      />

      {/* Activity selector bar */}
      <Card>
        <CardContent className="pt-6">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void loadActivityData(activityId)
            }}
            className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
          >
            <div className="md:col-span-5 space-y-1.5">
              <Label htmlFor="activity-select">Chọn Hoạt động</Label>
              {activities.length > 0 ? (
                <select
                  id="activity-select"
                  value={activityId}
                  onChange={(e) => {
                    const nextId = e.target.value
                    setActivityId(nextId)
                    if (nextId) void loadActivityData(nextId)
                  }}
                  className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-control text-foreground"
                >
                  <option value="">-- Chọn hoạt động cần điểm danh --</option>
                  {activities.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.status})
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  id="activity-select"
                  value={activityId}
                  onChange={(e) => setActivityId(e.target.value)}
                  placeholder="Nhập UUID hoạt động cần điều phối điểm danh..."
                />
              )}
            </div>
            <div className="md:col-span-4 space-y-1.5">
              <Label htmlFor="attendance-search">Tìm kiếm sinh viên (MSSV / Họ tên)</Label>
              <Input
                id="attendance-search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm theo tên hoặc MSSV..."
              />
            </div>
            <div className="md:col-span-3 flex gap-2">
              <Button type="submit" disabled={loading || !activityId.trim()} className="w-full">
                <RefreshCw className="size-4" />
                {loading ? "Đang tải..." : "Tải dữ liệu"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {banner && (
        <Alert variant={banner.type === "error" ? "destructive" : "default"}>
          {banner.type === "error" ? <AlertTriangle className="size-4" /> : <CheckCircle2 className="size-4" />}
          <AlertTitle>{banner.type === "error" ? "Lỗi thao tác" : "Thành công"}</AlertTitle>
          <AlertDescription>{banner.text}</AlertDescription>
        </Alert>
      )}

      {lastCloseResult && (
        <Card className="border-border bg-muted/30">
          <CardContent className="py-4 flex flex-wrap items-center gap-4 text-sm">
            <span className="font-semibold">Kết quả đóng phiên gần nhất:</span>
            <Badge variant="success">Hợp lệ: {lastCloseResult.validCount}</Badge>
            <Badge variant="warning">Bất thường: {lastCloseResult.anomalyCount}</Badge>
            <Badge variant="secondary">Tổng: {lastCloseResult.totalCount}</Badge>
          </CardContent>
        </Card>
      )}

      {/* Responsive Tab Bar */}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={activeTab === "control" ? "default" : "outline"}
          onClick={() => setActiveTab("control")}
        >
          <MapPin className="size-4" />
          Điều khiển phiên ({sessions.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "auto_fallback" ? "default" : "outline"}
          onClick={() => setActiveTab("auto_fallback")}
        >
          <ClipboardCheck className="size-4" />
          AUTO_FALLBACK ({autoFallbackSessions.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "anomalies" ? "default" : "outline"}
          onClick={() => setActiveTab("anomalies")}
        >
          <ShieldAlert className="size-4" />
          Ca bất thường ({anomalies.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "appeals" ? "default" : "outline"}
          onClick={() => setActiveTab("appeals")}
        >
          <AlertTriangle className="size-4" />
          Khiếu nại ({appeals.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "records" ? "default" : "outline"}
          onClick={() => setActiveTab("records")}
        >
          <UserCheck className="size-4" />
          Tất cả bản ghi ({records.length})
        </Button>
      </div>

      {/* Tab 1: Session Control & Manual Attendance */}
      {activeTab === "control" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Mở / Đóng phiên điểm danh</CardTitle>
              <CardDescription>
                Phiên chính dùng GPS Haversine + so cụm median (&gt;100m). Có thể mở thêm phiên QR dự phòng.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-36 space-y-1.5">
                  <Label htmlFor="session-duration">Thời lượng (phút)</Label>
                  <Input
                    id="session-duration"
                    type="number"
                    min={5}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 20)}
                  />
                </div>
                <Button
                  type="button"
                  disabled={!activityId.trim()}
                  onClick={() => void handleOpenSession("MAIN_ATTENDANCE")}
                >
                  <Play className="size-4" />
                  Mở điểm danh chính
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!activityId.trim()}
                  onClick={() => void handleOpenSession("QR")}
                >
                  <QrCode className="size-4" />
                  Mở mã QR dự phòng
                </Button>
              </div>

              <Separator />

              <div className="space-y-2">
                <p className="text-sm font-semibold">Danh sách phiên đã tạo</p>
                {sessions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Chưa có phiên điểm danh nào.</p>
                ) : (
                  <div className="space-y-2">
                    {sessions.map((s) => (
                      <div
                        key={s.sessionId}
                        className="flex flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="info">{s.sessionType}</Badge>
                            {s.closedAt ? (
                              <Badge variant="secondary">Đã đóng</Badge>
                            ) : (
                              <Badge variant="success">Đang mở</Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Mở: {new Date(s.openedAt).toLocaleString("vi-VN")}
                            {s.expiresAt ? ` · Hết hạn: ${new Date(s.expiresAt).toLocaleTimeString("vi-VN")}` : ""}
                          </p>
                          {s.qrToken && (
                            <p className="text-xs font-mono bg-muted px-2 py-1 rounded">
                              QR Token: {s.qrToken}
                            </p>
                          )}
                        </div>
                        {!s.closedAt && (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => void handleCloseSession(s.sessionId)}
                          >
                            <Square className="size-3.5" />
                            Đóng & Chạy lại cụm GPS
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Điểm danh thủ công dự phòng</CardTitle>
              <CardDescription>
                Dành cho sinh viên sự cố thiết bị. Nhập danh sách User UUID (ngăn cách bằng dấu phẩy hoặc xuống dòng).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleManualSubmit(e)} className="space-y-3">
                <textarea
                  rows={5}
                  value={manualUserIdsText}
                  onChange={(e) => setManualUserIdsText(e.target.value)}
                  placeholder="uuid-sv-1&#10;uuid-sv-2"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <Button type="submit" disabled={!activityId.trim() || !manualUserIdsText.trim()}>
                  <UserCheck className="size-4" />
                  Ghi nhận điểm danh thủ công
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 2: AUTO_FALLBACK Pending Approval */}
      {activeTab === "auto_fallback" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Phiên tự động chờ duyệt (AUTO_FALLBACK)</CardTitle>
            <CardDescription>
              Sinh ra khi hoạt động đã kết thúc nhưng BTC quên mở phiên điểm danh. Hệ thống chưa cộng ngày CTXH cho tới khi bạn duyệt chốt.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {autoFallbackSessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Không có phiên AUTO_FALLBACK nào đang chờ duyệt.</p>
            ) : (
              autoFallbackSessions.map((session) => (
                <div key={session.sessionId} className="rounded-md border border-border p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">Phiên {session.sessionId}</span>
                    <Badge variant="warning">Chờ BTC duyệt chốt</Badge>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`approve-auto-${session.sessionId}`}>
                      Danh sách User UUID được xác nhận tham gia
                    </Label>
                    <textarea
                      id={`approve-auto-${session.sessionId}`}
                      rows={3}
                      value={approveAutoIdsText}
                      onChange={(e) => setApproveAutoIdsText(e.target.value)}
                      placeholder="Nhập các User UUID cần duyệt chốt cộng ngày..."
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <Button type="button" onClick={() => void handleApproveAutoFallback(session.sessionId)}>
                    <CheckCircle2 className="size-4" />
                    Duyệt chốt & Cộng ngày CTXH
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 3: Anomalies (>100m / Out of Radius) */}
      {activeTab === "anomalies" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Danh sách ca bất thường GPS (ANOMALY_PENDING)</CardTitle>
            <CardDescription>
              Các bản ghi vượt bán kính địa điểm hoặc lệch tâm cụm median &gt; 100m.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {anomalies.length === 0 ? (
              <p className="text-sm text-muted-foreground">Không có ca bất thường nào cần xử lý.</p>
            ) : (
              anomalies.map((rec) => {
                const hasCoords = rec.latitude !== null && rec.longitude !== null
                const isMapOpen = expandedMapRecordId === rec.recordId
                const venue =
                  selectedActivity ??
                  activities.find((a) => a.id === activityId.trim()) ??
                  null

                return (
                  <div key={rec.recordId} className="rounded-md border border-border p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">
                          {rec.fullName || rec.userId} {rec.studentCode ? `(${rec.studentCode})` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Cách địa điểm: <strong>{rec.distanceToVenueMeters ?? "—"}m</strong> · Cách tâm cụm:{" "}
                          <strong>{rec.distanceToClusterMeters ?? "—"}m</strong>
                          {hasCoords && (
                            <>
                              {" · "}Tọa độ SV:{" "}
                              <span className="font-mono">
                                {rec.latitude!.toFixed(6)}, {rec.longitude!.toFixed(6)}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {hasCoords && venue && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setExpandedMapRecordId(isMapOpen ? null : rec.recordId)
                            }
                          >
                            <MapPin className="size-3.5" />
                            {isMapOpen ? "Ẩn bản đồ" : "Xem trên bản đồ"}
                          </Button>
                        )}
                        <Badge variant="warning">{rec.anomalyReason || "ANOMALY_PENDING"}</Badge>
                      </div>
                    </div>

                    {isMapOpen && hasCoords && venue && (
                      <MapPicker
                        latitude={venue.latitude}
                        longitude={venue.longitude}
                        radiusMeters={venue.geofenceRadiusMeters}
                        checkInPoint={{
                          latitude: rec.latitude!,
                          longitude: rec.longitude!,
                          label: rec.fullName || rec.studentCode || "Vị trí SV điểm danh",
                        }}
                        readOnly
                        heightClassName="h-64"
                      />
                    )}

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        value={reviewNotes[rec.recordId] ?? ""}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [rec.recordId]: e.target.value }))
                        }
                        placeholder="Ghi chú xác minh của BTC..."
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleReviewRecord(rec.recordId, true)}
                      >
                        <CheckCircle2 className="size-4" />
                        Chấp nhận
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => void handleReviewRecord(rec.recordId, false)}
                      >
                        <XCircle className="size-4" />
                        Từ chối
                      </Button>
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 4: Appeals with Signed URLs */}
      {activeTab === "appeals" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Đơn khiếu nại điểm danh</CardTitle>
            <CardDescription>
              Xem ảnh minh chứng qua Signed URL ngắn hạn và duyệt cộng ngày / thu hồi cảnh báo vắng mặt.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {appeals.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có đơn khiếu nại nào.</p>
            ) : (
              appeals.map((appeal) => (
                <div key={appeal.id} className="rounded-md border border-border p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">
                        {appeal.fullName || appeal.userId}{" "}
                        {appeal.studentCode ? `(${appeal.studentCode})` : ""}
                      </p>
                      <p className="mt-1 text-sm text-foreground">{appeal.reason}</p>
                    </div>
                    <Badge
                      variant={
                        appeal.status === "APPROVED"
                          ? "success"
                          : appeal.status === "REJECTED"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {appeal.status}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {appeal.evidenceUrls.map((url, idx) => (
                      <Button
                        key={url}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleOpenEvidenceSignedUrl(url)}
                      >
                        <ExternalLink className="size-3.5" />
                        Xem minh chứng #{idx + 1}
                      </Button>
                    ))}
                  </div>

                  {appeal.status === "PENDING" && (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        value={reviewNotes[appeal.id] ?? ""}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [appeal.id]: e.target.value }))
                        }
                        placeholder="Ghi chú duyệt khiếu nại..."
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleReviewAppeal(appeal.id, true)}
                      >
                        <CheckCircle2 className="size-4" />
                        Chấp nhận (Cộng ngày)
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => void handleReviewAppeal(appeal.id, false)}
                      >
                        <XCircle className="size-4" />
                        Từ chối
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 5: All Attendance Records */}
      {activeTab === "records" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Toàn bộ bản ghi điểm danh</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {records.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có bản ghi điểm danh nào.</p>
            ) : (
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-4">Sinh viên</th>
                    <th className="py-2 pr-4">Phương thức</th>
                    <th className="py-2 pr-4">Cách địa điểm</th>
                    <th className="py-2 pr-4">Cách cụm</th>
                    <th className="py-2 pr-4">Trạng thái</th>
                    <th className="py-2">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {records.map((rec) => (
                    <tr key={rec.recordId}>
                      <td className="py-2.5 pr-4 font-medium">
                        {rec.fullName || rec.userId}{" "}
                        {rec.studentCode ? (
                          <span className="text-xs text-muted-foreground">({rec.studentCode})</span>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-4">{rec.method}</td>
                      <td className="py-2.5 pr-4">
                        {rec.distanceToVenueMeters !== null ? `${rec.distanceToVenueMeters}m` : "—"}
                      </td>
                      <td className="py-2.5 pr-4">
                        {rec.distanceToClusterMeters !== null ? `${rec.distanceToClusterMeters}m` : "—"}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge
                          variant={
                            rec.status === "VALID" || rec.status === "APPROVED"
                              ? "success"
                              : rec.status === "REJECTED"
                                ? "destructive"
                                : "warning"
                          }
                        >
                          {rec.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-xs text-muted-foreground">
                        {new Date(rec.checkedAt).toLocaleString("vi-VN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
