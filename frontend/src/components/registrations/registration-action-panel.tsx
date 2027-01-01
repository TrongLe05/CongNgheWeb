"use client"

import * as React from "react"
import { CheckCircle2, Clock, FileUp, ShieldCheck, UserMinus, UserPlus } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import type { ActivityDetail } from "@/services/activity-service"
import {
  REGISTRATION_STATUS_LABELS,
  registrationService,
  type MyRegistrationStatus,
} from "@/services/registration-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"

export interface RegistrationActionPanelProps {
  activity: ActivityDetail
  onUpdated?: () => void
}

export function RegistrationActionPanel({ activity, onUpdated }: RegistrationActionPanelProps) {
  const { isAuthenticated } = useAuth()
  const [myReg, setMyReg] = React.useState<MyRegistrationStatus | null>(null)
  const [reloadTick, setReloadTick] = React.useState(0)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)

  const [showCancelForm, setShowCancelForm] = React.useState(false)
  const [cancelReason, setCancelReason] = React.useState("")
  const [evidenceUrls, setEvidenceUrls] = React.useState<string[]>([])
  const [uploadingEvidence, setUploadingEvidence] = React.useState(false)

  React.useEffect(() => {
    if (!isAuthenticated) return
    let active = true
    registrationService
      .getMyRegistration(activity.id)
      .then((res) => {
        if (active) setMyReg(res)
      })
      .catch(() => {
        // Ignore if not registered or unauthorized
      })
    return () => {
      active = false
    }
  }, [activity.id, isAuthenticated, reloadTick])

  const refresh = () => {
    setReloadTick((t) => t + 1)
    onUpdated?.()
  }

  const now = new Date()
  const openAt = activity.registrationOpenAt ? new Date(activity.registrationOpenAt) : null
  const closeAt = activity.registrationCloseAt ? new Date(activity.registrationCloseAt) : null
  const endAt = new Date(activity.endTime)
  const isBeforeOpen = Boolean(openAt && now < openAt)
  const isBeforeClose = !closeAt || now < closeAt
  const hasEarlyWhitelist = activity.whitelists.some(
    (w) => w.earlyAccessStartAt && now >= new Date(w.earlyAccessStartAt),
  )
  const isRegistrationBlockedBySchedule =
    (activity.status === "UPCOMING" || isBeforeOpen) && !hasEarlyWhitelist
  const isWithinMandatoryExcuseWindow = now <= new Date(endAt.getTime() + 24 * 3600 * 1000)

  const hasActiveRegistration =
    myReg?.status && myReg.status !== "CANCELLED"
  const isMandatoryReg =
    activity.isMandatory || myReg?.registrationType === "MANDATORY"

  const canSelfCancel =
    !isMandatoryReg &&
    isBeforeClose &&
    (myReg?.status === "REGISTERED" || myReg?.status === "WAITLISTED")

  const canSubmitCancelRequest =
    (isMandatoryReg &&
      isWithinMandatoryExcuseWindow &&
      (myReg?.status === "REGISTERED" || myReg?.status === "ABSENT")) ||
    (!isMandatoryReg &&
      !isBeforeClose &&
      (myReg?.status === "REGISTERED" || myReg?.status === "WAITLISTED"))

  const handleRegister = async () => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const res = await registrationService.register(activity.id)
      setNotice(
        res.status === "WAITLISTED"
          ? `Hoạt động đã đủ chỗ. Bạn đã vào Danh sách chờ (vị trí #${res.waitlistPosition ?? "?"}).`
          : "Đăng ký tham gia hoạt động thành công!",
      )
      refresh()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Đăng ký thất bại.")
    } finally {
      setBusy(false)
    }
  }

  const handleCancelOwn = async () => {
    if (!window.confirm("Xác nhận hủy đăng ký hoạt động này?")) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await registrationService.cancelOwn(activity.id)
      setNotice("Đã hủy đăng ký thành công.")
      refresh()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Hủy đăng ký thất bại.")
    } finally {
      setBusy(false)
    }
  }

  const handleEvidenceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingEvidence(true)
    setError(null)
    try {
      const uploaded = await registrationService.uploadEvidence(file, activity.id)
      const uploadedPath = uploaded.objectPath || uploaded.path || uploaded.publicUrl
      if (uploadedPath) {
        setEvidenceUrls((prev) => [...prev, uploadedPath])
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tải minh chứng thất bại.")
    } finally {
      setUploadingEvidence(false)
    }
  }

  const handleSubmitCancelRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cancelReason.trim()) {
      setError("Vui lòng nhập lý do xin hủy / xin phép vắng.")
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await registrationService.submitCancelRequest(activity.id, cancelReason.trim(), evidenceUrls)
      setNotice("Đã gửi đơn xin hủy / xin phép vắng chờ Ban tổ chức xét duyệt.")
      setShowCancelForm(false)
      setCancelReason("")
      setEvidenceUrls([])
      refresh()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gửi đơn thất bại.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader className="space-y-2">
        <CardTitle>Đăng ký tham gia</CardTitle>
        <CardDescription>
          {activity.registeredCount} / {activity.maxParticipants} chỗ đã đăng ký
          {activity.waitlistedCount > 0 ? ` · ${activity.waitlistedCount} danh sách chờ` : ""}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {activity.whitelists.length > 0 && (
          <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 p-3 text-caption text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>Hoạt động có áp dụng chính sách ưu tiên Whitelist (mở sớm / suất riêng).</span>
          </div>
        )}

        {isMandatoryReg && myReg?.status && (
          <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-caption text-destructive">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            <span>Bạn đã được tự động gán tham gia (Hoạt động bắt buộc).</span>
          </div>
        )}

        {myReg?.status && (
          <div className="rounded-md border border-border bg-card p-3 space-y-1 text-small">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Trạng thái của bạn:</span>
              <Badge variant={myReg.status === "REGISTERED" || myReg.status === "EXCUSED" ? "success" : myReg.status === "WAITLISTED" || myReg.status === "CANCEL_PENDING" ? "warning" : "secondary"}>
                {REGISTRATION_STATUS_LABELS[myReg.status] ?? myReg.status}
                {myReg.status === "WAITLISTED" && myReg.waitlistPosition ? ` (#${myReg.waitlistPosition})` : ""}
              </Badge>
            </div>
            {myReg.cancelReviewerNote && (
              <p className="text-caption text-muted-foreground">
                Ghi chú BTC: {myReg.cancelReviewerNote}
              </p>
            )}
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertTitle>Không thể thực hiện</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {notice && (
          <Alert>
            <AlertTitle>Thông báo</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}

        {!isAuthenticated ? (
          <p className="text-small text-muted-foreground">Vui lòng đăng nhập để đăng ký hoạt động này.</p>
        ) : (
          <div className="space-y-2">
            {!hasActiveRegistration && !activity.isArchived && activity.status !== "ENDED" && activity.status !== "CANCELLED" && (
              <Button
                type="button"
                className="w-full"
                onClick={() => void handleRegister()}
                disabled={busy || isRegistrationBlockedBySchedule || !isBeforeClose}
              >
                <UserPlus />
                {busy
                  ? "Đang xử lý..."
                  : isRegistrationBlockedBySchedule
                    ? "Chưa mở đăng ký"
                    : !isBeforeClose
                      ? "Đã hết hạn đăng ký"
                      : "Đăng ký tham gia"}
              </Button>
            )}

            {canSelfCancel && (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => void handleCancelOwn()}
                disabled={busy}
              >
                <UserMinus />
                Hủy đăng ký
              </Button>
            )}

            {canSubmitCancelRequest && !showCancelForm && (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => setShowCancelForm(true)}
                disabled={busy}
              >
                <Clock />
                {isMandatoryReg ? "Gửi đơn xin phép vắng (có minh chứng)" : "Gửi đơn xin hủy sau hạn"}
              </Button>
            )}

            {showCancelForm && (
              <form onSubmit={handleSubmitCancelRequest} className="space-y-3 rounded-md border border-border p-3">
                <div className="space-y-1">
                  <Label htmlFor="cancel-reason">Lý do *</Label>
                  <textarea
                    id="cancel-reason"
                    rows={3}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Nhập lý do chi tiết..."
                    className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-small"
                  />
                </div>

                <div className="space-y-1">
                  <Label>Minh chứng (ảnh / PDF)</Label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-card px-3 py-1.5 text-caption font-medium hover:bg-muted">
                    <FileUp className="size-3.5" />
                    {uploadingEvidence ? "Đang tải lên..." : "Tải tệp minh chứng"}
                    <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleEvidenceUpload} disabled={uploadingEvidence} />
                  </label>
                  {evidenceUrls.length > 0 && (
                    <p className="text-caption text-muted-foreground">
                      Đã đính kèm {evidenceUrls.length} tệp minh chứng.
                    </p>
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setShowCancelForm(false)}>
                    Đóng
                  </Button>
                  <Button type="submit" size="sm" disabled={busy}>
                    Gửi đơn
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
