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
import {
  ACTIVITY_STATUS_LABELS,
  activityService,
  type ActivityDetail,
} from "@/services/activity-service"
import { MapPicker } from "@/components/maps/map-picker"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
  }, [activityId])

  return (
    <div className="min-h-screen bg-frame text-foreground">
      <header className="sticky top-0 z-chrome border-b border-sidebar-border bg-dthu-navy text-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4">
          <Button
            asChild
            size="sm"
            variant="outline"
            className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
          >
            <Link href="/activities">
              <ArrowLeft />
              Quay lại danh sách
            </Link>
          </Button>
          <span className="truncate text-control font-semibold text-white">Chi tiết hoạt động CTXH</span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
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
                <Card>
                  <CardHeader>
                    <CardTitle>Đăng ký tham gia</CardTitle>
                    <CardDescription>
                      Trạng thái: {ACTIVITY_STATUS_LABELS[activity.status] ?? activity.status}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-small text-muted-foreground">
                    Khu vực thao tác đăng ký, hủy và gửi đơn xin phép (sẽ kích hoạt ở Plan 5).
                  </CardContent>
                </Card>
              </div>

              <div data-slot="attendance-panel">
                <Card>
                  <CardHeader>
                    <CardTitle>Điểm danh GPS</CardTitle>
                    <CardDescription>Phạm vi hợp lệ: {activity.geofenceRadiusMeters}m</CardDescription>
                  </CardHeader>
                  <CardContent className="text-small text-muted-foreground">
                    Khu vực điểm danh GPS và khiếu nại minh chứng (sẽ kích hoạt ở Plan 6).
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
