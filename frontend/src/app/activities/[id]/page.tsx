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
import { PageBreadcrumb } from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { ScrollTop } from "@/components/ui/scroll-top"
import { Separator } from "@/components/ui/separator"
import { SignedImage } from "@/components/ui/signed-image"
import { Skeleton } from "@/components/ui/skeleton"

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

  const handleUpdated = React.useCallback(() => {
    setReloadTick((t) => t + 1)
  }, [])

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

  const occupancyPct = React.useMemo(() => {
    if (!activity || activity.maxParticipants <= 0) return 0
    return Math.min(100, Math.round((activity.registeredCount / activity.maxParticipants) * 100))
  }, [activity])

  React.useEffect(() => {
    if (activity?.title) {
      document.title = `${activity.title} | Cổng CTXH — DTHU`
    }
  }, [activity?.title])

  return (
    <div className="flex min-h-screen flex-col bg-frame text-foreground">
      <PortalHeader />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1200px] flex-1 space-y-5 px-4 py-6 outline-none sm:px-6"
      >
        {/* Compact Top Bar: Breadcrumb + Back Button (no duplicate title box) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PageBreadcrumb
            items={[
              { label: "Trang chủ", href: "/" },
              { label: "Hoạt động CTXH", href: "/activities" },
              { label: activity?.title ?? "Chi tiết hoạt động" },
            ]}
          />
          <Button asChild size="sm" variant="outline">
            <Link href="/activities">
              <ArrowLeft aria-hidden />
              Quay lại danh sách
            </Link>
          </Button>
        </div>

        {loading ? (
          <div className="space-y-6">
            <Card className="space-y-4 p-6">
              <div className="flex gap-2">
                <Skeleton className="h-6 w-24 rounded-full" />
                <Skeleton className="h-6 w-28 rounded-full" />
              </div>
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
            </Card>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="space-y-4 p-6 lg:col-span-7">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-56 w-full rounded-lg" />
              </Card>
              <div className="space-y-4 lg:col-span-5">
                <Card className="space-y-3 p-6">
                  <Skeleton className="h-6 w-44" />
                  <Skeleton className="h-10 w-full" />
                </Card>
                <Card className="space-y-3 p-6">
                  <Skeleton className="h-6 w-44" />
                  <Skeleton className="h-10 w-full" />
                </Card>
              </div>
            </div>
          </div>
        ) : error || !activity ? (
          <Alert variant="destructive">
            <AlertTitle>Không thể hiển thị hoạt động</AlertTitle>
            <AlertDescription>{error || "Hoạt động không tồn tại."}</AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-6">
            {/* Full-Width Activity Overview Header Card */}
            <Card className="overflow-hidden border-brand-blue/15 bg-brand-white pb-0">
              {activity.coverImageUrl && (
                <div className="h-52 w-full overflow-hidden border-b border-brand-ice bg-brand-ice sm:h-60">
                  <SignedImage
                    path={activity.coverImageUrl}
                    alt={activity.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="space-y-3 px-5 pt-5 pb-5 sm:px-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default">
                    {ACTIVITY_STATUS_LABELS[activity.status] ?? activity.status}
                  </Badge>
                  {activity.isMandatory && (
                    <span className="inline-flex items-center rounded-full bg-brand-red px-2.5 py-[3px] text-label font-semibold text-brand-white">
                      Hoạt động bắt buộc
                    </span>
                  )}
                  {activity.isArchived && <Badge variant="secondary">Đã lưu trữ</Badge>}
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-ice px-3 py-[3px] text-label font-semibold text-brand-blue">
                    <Award className="size-3.5 text-brand-sky" aria-hidden />
                    {activity.socialWorkDays.toFixed(1)} ngày CTXH
                  </span>
                </div>

                <h1 className="m-0 text-heading font-bold tracking-tight text-brand-blue sm:text-[28px]">
                  {activity.title}
                </h1>

                <p className="m-0 text-body text-muted-foreground">
                  Đơn vị tổ chức:{" "}
                  <strong className="font-semibold text-foreground">
                    {activity.organizerUnitName || activity.facultyName || "Cấp Trường"}
                  </strong>
                  {activity.semesterName ? ` · ${activity.semesterName}` : ""}
                  {activity.categoryName ? ` · ${activity.categoryName}` : ""}
                </p>

                {activity.cancellationReason && (
                  <Alert variant="destructive" className="mt-2">
                    <AlertTitle>Hoạt động đã bị hủy</AlertTitle>
                    <AlertDescription>{activity.cancellationReason}</AlertDescription>
                  </Alert>
                )}
              </div>

              {/* Clean 4-Column Key Facts Strip */}
              <div className="grid grid-cols-1 gap-4 border-t border-brand-blue/15 bg-brand-ice/45 px-5 py-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
                <div className="space-y-1">
                  <p className="m-0 flex items-center gap-1.5 text-caption font-semibold text-brand-blue">
                    <CalendarDays className="size-4 shrink-0 text-brand-sky" aria-hidden />
                    Thời gian diễn ra
                  </p>
                  <p className="m-0 text-small font-medium text-foreground">
                    {formatDateTime(activity.startTime)}
                  </p>
                  <p className="m-0 text-caption text-muted-foreground">
                    đến {formatDateTime(activity.endTime)}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="m-0 flex items-center gap-1.5 text-caption font-semibold text-brand-blue">
                    <Clock className="size-4 shrink-0 text-brand-sky" aria-hidden />
                    Thời gian đăng ký
                  </p>
                  <p className="m-0 text-small font-medium text-foreground">
                    {formatDateTime(activity.registrationOpenAt)}
                  </p>
                  <p className="m-0 text-caption text-muted-foreground">
                    đóng {formatDateTime(activity.registrationCloseAt)}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="m-0 flex items-center gap-1.5 text-caption font-semibold text-brand-blue">
                    <MapPin className="size-4 shrink-0 text-brand-sky" aria-hidden />
                    Địa điểm &amp; Geofence
                  </p>
                  <p className="m-0 text-small font-medium text-foreground">{activity.locationName}</p>
                  <p className="m-0 text-caption text-muted-foreground">
                    Bán kính GPS: {activity.geofenceRadiusMeters}m
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="m-0 flex items-center gap-1.5 text-caption font-semibold text-brand-blue">
                      <Users className="size-4 shrink-0 text-brand-sky" aria-hidden />
                      Chỉ tiêu tham gia
                    </p>
                    <span className="font-mono text-caption font-bold text-brand-blue">
                      {occupancyPct}%
                    </span>
                  </div>
                  <p className="m-0 text-small font-medium text-foreground">
                    {activity.registeredCount} / {activity.maxParticipants} đã đăng ký
                    {activity.waitlistedCount > 0 ? ` · ${activity.waitlistedCount} chờ` : ""}
                  </p>
                  <Progress value={occupancyPct} className="h-1.5 bg-brand-white [&>div]:bg-brand-sky" />
                </div>
              </div>
            </Card>

            {/* Balanced 2-Column Workspace: Unified Details & Map (Left) + Sticky Actions (Right) */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              {/* Left (7 cols): Single unified card for Description, Whitelist & GPS Map */}
              <Card className="border-brand-blue/15 bg-brand-white lg:col-span-7">
                <CardHeader>
                  <CardTitle className="text-brand-blue">Thông tin chi tiết &amp; Địa điểm</CardTitle>
                  <CardDescription>
                    Nội dung triển khai, điều kiện ưu tiên và vị trí điểm danh GPS của hoạt động.
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                  <section aria-labelledby="desc-heading" className="space-y-2">
                    <h3 id="desc-heading" className="m-0 text-emph font-semibold text-foreground">
                      Mô tả hoạt động
                    </h3>
                    <p className="m-0 max-w-[65ch] whitespace-pre-line text-body leading-relaxed text-muted-foreground">
                      {activity.description || "Chưa có mô tả chi tiết cho hoạt động này."}
                    </p>
                  </section>

                  {activity.whitelists.length > 0 && (
                    <>
                      <Separator />
                      <section aria-labelledby="whitelist-heading" className="space-y-2.5">
                        <h3
                          id="whitelist-heading"
                          className="m-0 flex items-center gap-2 text-emph font-semibold text-foreground"
                        >
                          <ShieldCheck className="size-4 text-brand-blue" aria-hidden />
                          Chính sách ưu tiên (Whitelist)
                        </h3>
                        <ul className="m-0 list-none space-y-2 p-0 text-small text-muted-foreground">
                          {activity.whitelists.map((w, idx) => (
                            <li
                              key={w.id ?? `${w.ruleType}-${w.targetValue}-${idx}`}
                              className="rounded-lg border border-brand-blue/15 bg-brand-ice/40 px-3.5 py-2.5"
                            >
                              <span className="font-semibold text-brand-blue">
                                {w.ruleType}: {w.targetValue}
                              </span>
                              {w.earlyAccessStartAt &&
                                ` · Mở sớm từ ${formatDateTime(w.earlyAccessStartAt)}`}
                              {w.isSeparateQuota &&
                                ` · Suất riêng${w.separateQuotaLimit ? ` (tối đa ${w.separateQuotaLimit})` : ""}`}
                            </li>
                          ))}
                        </ul>
                      </section>
                    </>
                  )}

                  <Separator />

                  <section aria-labelledby="map-heading" className="space-y-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3
                        id="map-heading"
                        className="m-0 flex items-center gap-2 text-emph font-semibold text-foreground"
                      >
                        <MapPin className="size-4 text-brand-sky" aria-hidden />
                        Bản đồ vị trí &amp; Phạm vi GPS
                      </h3>
                      <span className="text-caption text-muted-foreground">
                        Bán kính hợp lệ {activity.geofenceRadiusMeters}m
                      </span>
                    </div>
                    <MapPicker
                      latitude={activity.latitude}
                      longitude={activity.longitude}
                      radiusMeters={activity.geofenceRadiusMeters}
                      readOnly
                      heightClassName="h-60"
                    />
                  </section>
                </CardContent>
              </Card>

              {/* Right (5 cols): Sticky Registration & Attendance Action Panels */}
              <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
                <div data-slot="registration-panel">
                  <RegistrationActionPanel activity={activity} onUpdated={handleUpdated} />
                </div>

                <div data-slot="attendance-panel">
                  <AttendanceButtonPanel activityId={activity.id} />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <PortalFooter />
      <ScrollTop />
    </div>
  )
}
