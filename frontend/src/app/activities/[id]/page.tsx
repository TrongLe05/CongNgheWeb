"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  Award,
  CalendarDays,
  Clock,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react"
import { ApiError } from "@/lib/api-client"
import { signalRClient } from "@/lib/signalr-client"
import {
  ACTIVITY_STATUS_LABELS,
  activityService,
  type ActivityDetail,
} from "@/services/activity-service"
import { PortalFooter } from "@/components/layout/portal-footer"
import { PortalHeader } from "@/components/layout/portal-header"
import { MapPicker } from "@/components/maps/map-picker"
import { AttendanceButtonPanel } from "@/components/attendance/attendance-button-panel"
import { RegistrationActionPanel } from "@/components/registrations/registration-action-panel"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHead } from "@/components/ui/page-chrome"
import { Separator } from "@/components/ui/separator"

function formatDateTime(value: string | null) {
  if (!value) return "Chưa thiết lập"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export default function ActivityDetailPage() {
  const params = useParams<{ id: string }>()
  const activityId = params?.id

  const [activity, setActivity] = React.useState<ActivityDetail | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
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
    const offChanged = signalRClient.on<{ activityId?: string }>("ActivitiesChanged", bumpIfMatch)
    const offPromoted = signalRClient.on<{ activityId?: string }>("WaitlistPromoted", bumpIfMatch)
    const offRemoved = signalRClient.on<{ activityId?: string }>("RegistrationRemoved", bumpIfMatch)
    const offReviewed = signalRClient.on<{ activityId?: string }>("CancelRequestReviewed", bumpIfMatch)

    return () => {
      offSlots()
      offCancelled()
      offChanged()
      offPromoted()
      offRemoved()
      offReviewed()
      void signalRClient.leaveActivityGroup(activityId)
    }
  }, [activityId])

  React.useEffect(() => {
    if (!activityId) return
    let active = true
    activityService
      .getById(activityId)
      .then((data) => {
        if (active) {
          setActivity(data)
          setError(null)
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : "Không thể tải chi tiết hoạt động.")
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [activityId, reloadTick])

  return (
    <div className="min-h-screen flex flex-col bg-frame text-foreground">
      <PortalHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 space-y-5">
        <PageHead
          leading={
            <Button asChild size="sm" variant="outline">
              <Link href="/activities">
                <ArrowLeft />
                Quay lại
              </Link>
            </Button>
          }
          title={activity?.title ?? "Chi tiết hoạt động CTXH"}
          description={activity ? (activity.organizerUnitName || activity.facultyName || "Cấp Trường") : "Thông tin chi tiết, bản đồ địa điểm và đăng ký tham gia"}
        />
        {loading ? (
          <Card className="h-72 animate-pulse bg-muted/40" />
        ) : error || !activity ? (
          <Alert variant="destructive">
            <AlertTitle>Không thể hiển thị hoạt động</AlertTitle>
            <AlertDescription>{error || "Hoạt động không tồn tại."}</AlertDescription>
          </Alert>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Main Column */}
            <div className="space-y-6 lg:col-span-2">
              <Card>
                {activity.coverImageUrl && (
                  <div className="h-56 w-full overflow-hidden rounded-t-lg border-b border-border bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activity.coverImageUrl}
                      alt={activity.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                <CardHeader className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="default">
                      {ACTIVITY_STATUS_LABELS[activity.status] ?? activity.status}
                    </Badge>
                    {activity.isMandatory && <Badge variant="destructive">Hoạt động bắt buộc</Badge>}
                    {activity.isArchived && <Badge variant="secondary">Đã lưu trữ</Badge>}
                    <Badge variant="info">
                      <Award />
                      {activity.socialWorkDays.toFixed(1)} ngày CTXH
                    </Badge>
                  </div>
                  <CardTitle className="text-heading">{activity.title}</CardTitle>
                  <CardDescription>
                    Đơn vị tổ chức: {activity.organizerUnitName || activity.facultyName || "Cấp Trường"}
                    {activity.semesterName ? ` · ${activity.semesterName}` : ""}
                    {activity.categoryName ? ` · ${activity.categoryName}` : ""}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/30 p-4 sm:grid-cols-2 text-small">
                    <div className="flex items-start gap-2">
                      <CalendarDays className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div>
                        <p className="font-semibold text-foreground">Thời gian diễn ra</p>
                        <p className="text-muted-foreground">
                          {formatDateTime(activity.startTime)} — {formatDateTime(activity.endTime)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Clock className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div>
                        <p className="font-semibold text-foreground">Mở / Đóng đăng ký</p>
                        <p className="text-muted-foreground">
                          {formatDateTime(activity.registrationOpenAt)} — {formatDateTime(activity.registrationCloseAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div>
                        <p className="font-semibold text-foreground">Địa điểm</p>
                        <p className="text-muted-foreground">
                          {activity.locationName} (bán kính {activity.geofenceRadiusMeters}m)
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Users className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div>
                        <p className="font-semibold text-foreground">Số lượng tham gia</p>
                        <p className="text-muted-foreground">
                          {activity.registeredCount} / {activity.maxParticipants} đã đăng ký
                          {activity.waitlistedCount > 0 ? ` · ${activity.waitlistedCount} danh sách chờ` : ""}
                        </p>
                      </div>
                    </div>
                  </div>

                  {activity.cancellationReason && (
                    <Alert variant="destructive">
                      <AlertTitle>Hoạt động đã bị hủy</AlertTitle>
                      <AlertDescription>{activity.cancellationReason}</AlertDescription>
                    </Alert>
                  )}

                  <Separator />

                  <div className="space-y-2">
                    <h2 className="text-title font-bold">Mô tả chi tiết</h2>
                    <p className="whitespace-pre-line text-body text-muted-foreground">
                      {activity.description || "Chưa có mô tả chi tiết cho hoạt động này."}
                    </p>
                  </div>

                  {activity.whitelists.length > 0 && (
                    <>
                      <Separator />
                      <div className="space-y-2">
                        <h2 className="flex items-center gap-2 text-title font-bold">
                          <ShieldCheck className="size-4 text-primary" />
                          Chính sách ưu tiên (Whitelist)
                        </h2>
                        <ul className="space-y-1.5 text-small text-muted-foreground">
                          {activity.whitelists.map((w, idx) => (
                            <li key={w.id ?? idx} className="rounded-md border border-border bg-card px-3 py-2">
                              <span className="font-semibold text-foreground">
                                {w.ruleType}: {w.targetValue}
                              </span>
                              {w.earlyAccessStartAt && ` · Mở sớm từ ${formatDateTime(w.earlyAccessStartAt)}`}
                              {w.isSeparateQuota &&
                                ` · Suất riêng${w.separateQuotaLimit ? ` (tối đa ${w.separateQuotaLimit})` : ""}`}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Location Minimap */}
              <Card>
                <CardHeader>
                  <CardTitle>Bản đồ vị trí & Phạm vi điểm danh GPS</CardTitle>
                  <CardDescription>
                    {activity.locationName} — Bán kính hợp lệ {activity.geofenceRadiusMeters} mét
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <MapPicker
                    latitude={activity.latitude}
                    longitude={activity.longitude}
                    radiusMeters={activity.geofenceRadiusMeters}
                    readOnly
                    heightClassName="h-64"
                  />
                </CardContent>
              </Card>
            </div>

            {/* Side Slots for Plan 5 (Registration) & Plan 6 (Attendance) */}
            <div className="space-y-4">
              <div data-slot="registration-panel">
                <RegistrationActionPanel
                  activity={activity}
                  onUpdated={() => setReloadTick((t) => t + 1)}
                />
              </div>

              <div data-slot="attendance-panel">
                <AttendanceButtonPanel
                  activityId={activity.id}
                  activityTitle={activity.title}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      <PortalFooter />
    </div>
  )
}
