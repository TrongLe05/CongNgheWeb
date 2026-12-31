"use client"

import * as React from "react"
import { AlertTriangle, CheckCircle2, FileUp, MapPin, QrCode, Send } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { signalRClient } from "@/lib/signalr-client"
import {
  attendanceService,
  type AttendanceSessionDto,
  type CheckInResponse,
} from "@/services/attendance-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

interface AttendanceButtonPanelProps {
  activityId: string
  activityTitle?: string
}

export function AttendanceButtonPanel({ activityId, activityTitle }: AttendanceButtonPanelProps) {
  const { isAuthenticated, hasPermission } = useAuth()
  const [sessions, setSessions] = React.useState<AttendanceSessionDto[]>([])
  const [checkInResult, setCheckInResult] = React.useState<CheckInResponse | null>(null)
  const [checkingIn, setCheckingIn] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [qrInput, setQrInput] = React.useState("")
  const [showQrMode, setShowQrMode] = React.useState(false)

  // Appeal form state
  const [showAppealForm, setShowAppealForm] = React.useState(false)
  const [appealReason, setAppealReason] = React.useState("")
  const [evidencePaths, setEvidencePaths] = React.useState<string[]>([])
  const [uploadingEvidence, setUploadingEvidence] = React.useState(false)
  const [submittingAppeal, setSubmittingAppeal] = React.useState(false)
  const [appealSuccess, setAppealSuccess] = React.useState<string | null>(null)

  const [nowMs, setNowMs] = React.useState<number>(0)

  const fetchSessions = React.useCallback(async (id: string) => {
    const list = await attendanceService.getSessions(id)
    setSessions(list)
    setNowMs(Date.now())
  }, [])

  React.useEffect(() => {
    if (!isAuthenticated || !activityId) return
    let cancelled = false

    async function init() {
      try {
        const list = await attendanceService.getSessions(activityId)
        if (!cancelled) {
          setSessions(list)
          setNowMs(Date.now())
        }
      } catch {
        // Ignore if student has not loaded sessions yet
      }
    }

    void init()
    void signalRClient.joinActivityGroup(activityId)

    const offOpened = signalRClient.on<{ activityId: string }>("AttendanceSessionOpened", (payload) => {
      if (payload.activityId === activityId) {
        void fetchSessions(activityId).catch(() => {})
      }
    })
    const offClosed = signalRClient.on<{ activityId: string }>("AttendanceSessionClosed", (payload) => {
      if (payload.activityId === activityId) {
        void fetchSessions(activityId).catch(() => {})
      }
    })

    return () => {
      cancelled = true
      offOpened()
      offClosed()
      void signalRClient.leaveActivityGroup(activityId)
    }
  }, [activityId, isAuthenticated, fetchSessions])

  const isSessionOpen = React.useCallback(
    (s: AttendanceSessionDto) => {
      if (s.closedAt) return false
      if (s.expiresAt && nowMs > 0 && new Date(s.expiresAt).getTime() < nowMs) return false
      return true
    },
    [nowMs],
  )

  const activeGpsSession = React.useMemo(
    () => sessions.find((s) => isSessionOpen(s) && s.sessionType === "MAIN_ATTENDANCE") ?? null,
    [sessions, isSessionOpen],
  )

  const activeQrSession = React.useMemo(
    () => sessions.find((s) => isSessionOpen(s) && s.sessionType === "QR") ?? null,
    [sessions, isSessionOpen],
  )

  const activeSession = activeGpsSession ?? activeQrSession

  const handleGpsCheckIn = async () => {
    if (!activeGpsSession) return
    setErrorMessage(null)

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErrorMessage("Trình duyệt không hỗ trợ định vị GPS. Hãy dùng mã QR dự phòng hoặc gửi khiếu nại.")
      return
    }

    setCheckingIn(true)
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        })
      })

      const res = await attendanceService.checkIn(activeGpsSession.sessionId, {
        method: "GPS_BUTTON",
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      })
      setCheckInResult(res)
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message)
      } else {
        setErrorMessage("Không lấy được tọa độ GPS. Vui lòng cấp quyền vị trí hoặc sử dụng mã QR dự phòng.")
      }
    } finally {
      setCheckingIn(false)
    }
  }

  const handleQrCheckIn = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeQrSession || !qrInput.trim()) return
    setErrorMessage(null)
    setCheckingIn(true)
    try {
      const res = await attendanceService.checkIn(activeQrSession.sessionId, {
        method: "QR",
        qrToken: qrInput.trim(),
      })
      setCheckInResult(res)
      setQrInput("")
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Mã QR không hợp lệ.")
    } finally {
      setCheckingIn(false)
    }
  }

  const handleUploadEvidence = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setErrorMessage(null)
    setUploadingEvidence(true)
    try {
      const uploaded = await attendanceService.uploadEvidence(activityId, file)
      setEvidencePaths((prev) => [...prev, uploaded.objectPath])
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Tải ảnh minh chứng thất bại.")
    } finally {
      setUploadingEvidence(false)
      e.target.value = ""
    }
  }

  const handleSubmitAppeal = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setAppealSuccess(null)
    if (!appealReason.trim() || evidencePaths.length === 0) {
      setErrorMessage("Vui lòng nhập lý do và tải lên ít nhất 1 ảnh minh chứng.")
      return
    }
    setSubmittingAppeal(true)
    try {
      await attendanceService.createAppeal(activityId, {
        attendanceRecordId: checkInResult?.recordId ?? null,
        reason: appealReason.trim(),
        evidenceUrls: evidencePaths,
      })
      setAppealSuccess("Đã gửi khiếu nại điểm danh thành công. Ban tổ chức sẽ sớm xem xét.")
      setAppealReason("")
      setEvidencePaths([])
      setShowAppealForm(false)
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Gửi khiếu nại thất bại.")
    } finally {
      setSubmittingAppeal(false)
    }
  }

  if (!isAuthenticated || !hasPermission("attendance.checkin")) {
    return null
  }

  return (
    <Card className="w-full border-border bg-card">
      <CardHeader className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <MapPin className="size-4 text-primary" />
            Điểm danh GPS thông minh
          </CardTitle>
          {activeSession ? (
            <Badge variant="success">Đang mở điểm danh</Badge>
          ) : (
            <Badge variant="secondary">Chưa mở phiên</Badge>
          )}
        </div>
        {activityTitle && <CardDescription>{activityTitle}</CardDescription>}
      </CardHeader>

      <CardContent className="space-y-4">
        {errorMessage && (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" />
            <AlertTitle>Thông báo</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        {appealSuccess && (
          <Alert>
            <CheckCircle2 className="size-4 text-emerald-600" />
            <AlertTitle>Đã gửi khiếu nại</AlertTitle>
            <AlertDescription>{appealSuccess}</AlertDescription>
          </Alert>
        )}

        {checkInResult ? (
          <div className="rounded-md border border-border bg-muted/40 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">Kết quả điểm danh</span>
              <Badge variant={checkInResult.status === "VALID" ? "success" : "warning"}>
                {checkInResult.status === "VALID"
                  ? "Đã ghi nhận hợp lệ"
                  : "Đang chờ xác minh vị trí"}
              </Badge>
            </div>
            {checkInResult.distanceToVenueMeters !== null && (
              <p className="text-xs text-muted-foreground">
                Khoảng cách tới địa điểm: <strong>{checkInResult.distanceToVenueMeters}m</strong>
                {checkInResult.distanceToClusterMeters !== null && (
                  <>
                    {" · "}Khoảng cách tới tâm cụm: <strong>{checkInResult.distanceToClusterMeters}m</strong>
                  </>
                )}
              </p>
            )}
            {checkInResult.anomalyReason && (
              <p className="text-xs text-amber-700">
                Lý do cần xác minh: <strong>{checkInResult.anomalyReason}</strong>
              </p>
            )}
          </div>
        ) : activeSession ? (
          <div className="space-y-3">
            {activeGpsSession && (
              <Button
                type="button"
                size="lg"
                className="w-full"
                disabled={checkingIn}
                onClick={() => void handleGpsCheckIn()}
              >
                <MapPin className="size-4" />
                {checkingIn ? "Đang xác thực vị trí GPS..." : "Điểm danh ngay (GPS)"}
              </Button>
            )}

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Hết hạn lúc:{" "}
                {activeSession.expiresAt
                  ? new Date(activeSession.expiresAt).toLocaleTimeString("vi-VN")
                  : "Khi BTC đóng"}
              </span>
              {activeGpsSession && activeQrSession && (
                <button
                  type="button"
                  className="underline hover:text-foreground"
                  onClick={() => setShowQrMode((v) => !v)}
                >
                  {showQrMode ? "Ẩn nhập mã QR" : "Dùng mã QR dự phòng"}
                </button>
              )}
            </div>

            {activeQrSession && (!activeGpsSession || showQrMode) && (
              <form onSubmit={(e) => void handleQrCheckIn(e)} className="flex flex-col sm:flex-row gap-2 pt-1">
                <Input
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Nhập mã QR từ Ban tổ chức"
                  className="flex-1"
                />
                <Button type="submit" variant={activeGpsSession ? "outline" : "default"} disabled={checkingIn || !qrInput.trim()}>
                  <QrCode className="size-4" />
                  Xác nhận QR
                </Button>
              </form>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nút điểm danh sẽ tự động bật sáng ngay khi Ban tổ chức mở phiên (không cần tải lại trang).
          </p>
        )}

        <Separator />

        <div className="space-y-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            onClick={() => setShowAppealForm((v) => !v)}
          >
            <FileUp className="size-4" />
            {showAppealForm ? "Đóng form khiếu nại" : "Gửi khiếu nại / Bổ sung minh chứng"}
          </Button>

          {showAppealForm && (
            <form onSubmit={(e) => void handleSubmitAppeal(e)} className="space-y-3 rounded-md border border-border p-3">
              <div className="space-y-1.5">
                <Label htmlFor="appeal-reason">Giải trình lý do</Label>
                <textarea
                  id="appeal-reason"
                  rows={3}
                  value={appealReason}
                  onChange={(e) => setAppealReason(e.target.value)}
                  placeholder="Ví dụ: Có tham gia đầy đủ nhưng điện thoại lỗi GPS / hết pin quên bấm điểm danh..."
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="appeal-evidence">Ảnh minh chứng (lưu bảo mật trong evidences/)</Label>
                <Input
                  id="appeal-evidence"
                  type="file"
                  accept="image/*,.pdf"
                  disabled={uploadingEvidence}
                  onChange={(e) => void handleUploadEvidence(e)}
                />
                {evidencePaths.length > 0 && (
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {evidencePaths.map((p) => (
                      <li key={p} className="truncate">
                        • {p}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Button type="submit" size="sm" disabled={submittingAppeal || uploadingEvidence}>
                <Send className="size-4" />
                {submittingAppeal ? "Đang gửi..." : "Gửi khiếu nại"}
              </Button>
            </form>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
