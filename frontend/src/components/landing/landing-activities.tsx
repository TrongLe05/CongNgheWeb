"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, CalendarDays, Clock, LogIn, MapPin, Users } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import {
  ACTIVITY_STATUS_LABELS,
  activityService,
  type ActivityStatus,
  type ActivitySummary,
} from "@/services/activity-service"
import { ActivityCoverPlaceholder } from "@/components/activities/activity-cover-placeholder"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Carousel,
  CarouselContent,
  CarouselDots,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import { EmptyState } from "@/components/ui/empty-state"
import { Progress } from "@/components/ui/progress"
import { SignedImage } from "@/components/ui/signed-image"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { LANDING_PREVIEW_ACTIVITIES } from "./landing-data"
import type { LandingActivityPreview } from "./types"

function getStatusVariant(
  status: ActivityStatus,
): "default" | "secondary" | "destructive" | "warning" | "success" | "info" | "outline" {
  switch (status) {
    case "REGISTRATION_OPEN":
      return "success"
    case "IN_PROGRESS":
      return "info"
    case "UPCOMING":
      return "default"
    case "PENDING":
      return "warning"
    case "REJECTED":
    case "CANCELLED":
      return "destructive"
    default:
      return "secondary"
  }
}

function formatDateShort(value: string): string {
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

const LiveActivityCard = React.memo(function LiveActivityCard({ activity }: { activity: ActivitySummary }) {
  const occupancyPct =
    activity.maxParticipants > 0
      ? Math.min(100, Math.round((activity.registeredCount / activity.maxParticipants) * 100))
      : 0

  return (
    <Card className="flex h-full w-full flex-col overflow-hidden border-brand-blue/15 bg-brand-white">
      <div className="h-40 w-full overflow-hidden border-b border-brand-blue/15 bg-brand-ice">
        {activity.coverImageUrl ? (
          <SignedImage
            path={activity.coverImageUrl}
            alt={activity.title}
            className="h-full w-full object-cover"
            fallback={<ActivityCoverPlaceholder categoryName={activity.categoryName} />}
          />
        ) : (
          <ActivityCoverPlaceholder categoryName={activity.categoryName} />
        )}
      </div>

      <CardHeader className="space-y-2 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={getStatusVariant(activity.status)}>
            {ACTIVITY_STATUS_LABELS[activity.status] ?? activity.status}
          </Badge>
          {activity.isMandatory && (
            <span className="inline-flex items-center rounded-full bg-brand-red px-2.5 py-[3px] text-label font-semibold text-brand-white">
              Bắt buộc
            </span>
          )}
          <span className="inline-flex items-center rounded-full bg-brand-ice px-2.5 py-[3px] text-label font-semibold text-brand-blue">
            {activity.socialWorkDays.toFixed(1)} ngày
          </span>
        </div>
        <CardTitle as="h3" className="line-clamp-2 text-lead leading-snug text-brand-blue">
          {activity.title}
        </CardTitle>
        <CardDescription className="truncate">
          {activity.organizerUnitName || activity.facultyName || "Cấp Trường"}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 space-y-2 text-small text-muted-foreground">
        <p className="m-0 flex items-center gap-2">
          <Clock className="size-4 shrink-0 text-brand-sky" aria-hidden />
          <span className="truncate">{formatDateShort(activity.startTime)}</span>
        </p>
        <p className="m-0 flex items-center gap-2">
          <MapPin className="size-4 shrink-0 text-brand-sky" aria-hidden />
          <span className="truncate">{activity.locationName}</span>
        </p>
        <div className="space-y-1 pt-1">
          <div className="flex items-center justify-between text-caption">
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-3.5 text-brand-blue" aria-hidden />
              {activity.registeredCount} / {activity.maxParticipants} chỗ
            </span>
            <span className="font-mono font-semibold text-brand-blue">{occupancyPct}%</span>
          </div>
          <Progress value={occupancyPct} className="h-1.5 bg-brand-ice [&>div]:bg-brand-sky" />
        </div>
      </CardContent>

      <CardFooter className="border-t border-brand-blue/15 pt-3">
        <Button
          asChild
          className="w-full border-brand-blue bg-brand-blue text-brand-white hover:border-brand-blue-dark hover:bg-brand-blue-dark"
        >
          <Link href={`/activities/${activity.id}`}>
            Xem chi tiết &amp; Đăng ký
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  )
})

const PreviewActivityCard = React.memo(function PreviewActivityCard({
  item,
}: {
  item: LandingActivityPreview
}) {
  return (
    <Card className="flex h-full w-full flex-col justify-between border-brand-blue/15 bg-brand-white">
      <div>
        <div className="flex h-11 w-full items-center justify-between rounded-t-xl border-b border-brand-blue/15 bg-brand-ice px-4">
          <span className="truncate text-caption font-semibold text-brand-blue">{item.unit}</span>
          <span className="shrink-0 rounded-full bg-brand-blue px-2.5 py-0.5 text-micro font-semibold text-brand-white">
            {item.days}
          </span>
        </div>
        <CardHeader className="space-y-2 pb-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full border border-brand-sky/40 bg-brand-ice px-2.5 py-0.5 text-micro font-semibold text-brand-blue">
              {item.categoryLabel}
            </span>
            <span className="text-caption font-semibold text-brand-red">{item.status}</span>
          </div>
          <CardTitle as="h3" className="line-clamp-2 text-lead leading-snug text-brand-blue">
            {item.title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5 text-small text-muted-foreground">
          <p className="m-0 flex items-center gap-2">
            <MapPin className="size-4 shrink-0 text-brand-sky" aria-hidden />
            <span className="truncate">{item.location}</span>
          </p>
          <p className="m-0 flex items-center gap-2">
            <CalendarDays className="size-4 shrink-0 text-brand-sky" aria-hidden />
            <span className="truncate">{item.schedule}</span>
          </p>
        </CardContent>
      </div>
      <CardFooter className="border-t border-brand-blue/15 pt-3">
        <Button
          variant="outline"
          className="w-full border-brand-blue/35 bg-brand-white text-brand-blue hover:border-brand-blue hover:bg-brand-ice hover:text-brand-blue"
          asChild
        >
          <Link href="/login">
            <LogIn aria-hidden />
            Đăng nhập để đăng ký
          </Link>
        </Button>
      </CardFooter>
    </Card>
  )
})

export const LandingActivities = React.memo(function LandingActivities() {
  const { isAuthenticated } = useAuth()
  const [liveItems, setLiveItems] = React.useState<ActivitySummary[]>([])
  const [hasLoaded, setHasLoaded] = React.useState(false)
  const [categoryTab, setCategoryTab] = React.useState("all")

  React.useEffect(() => {
    if (!isAuthenticated) return
    let active = true
    activityService
      .getActivities({ page: 1, pageSize: 9, sortBy: "startTime", sortOrder: "desc" })
      .then((res) => {
        if (active) setLiveItems(res.items)
      })
      .catch(() => {
        // Fallback gracefully to empty state
      })
      .finally(() => {
        if (active) setHasLoaded(true)
      })
    return () => {
      active = false
    }
  }, [isAuthenticated])

  const loading = isAuthenticated && !hasLoaded

  const filteredPreview = React.useMemo(
    () =>
      categoryTab === "all"
        ? LANDING_PREVIEW_ACTIVITIES
        : LANDING_PREVIEW_ACTIVITIES.filter((item) => item.category === categoryTab),
    [categoryTab],
  )

  return (
    <section
      id="hoat-dong"
      aria-labelledby="activities-heading"
      className="border-y border-brand-blue/15 bg-brand-ice/50"
    >
      <div className="mx-auto max-w-[1240px] space-y-6 px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-white px-3 py-0.5 text-caption font-semibold text-brand-blue">
              <CalendarDays className="size-3.5 text-brand-sky" aria-hidden />
              Hoạt động tiêu biểu
            </span>
            <h2 id="activities-heading" className="m-0 text-heading font-bold tracking-tight text-brand-blue">
              {isAuthenticated ? "Hoạt động CTXH mới nhất" : "Chương trình CTXH tiêu biểu"}
            </h2>
            <p className="m-0 text-body leading-relaxed text-muted-foreground">
              {isAuthenticated
                ? "Các hoạt động đang triển khai và mở đăng ký trong học kỳ hiện tại."
                : "Khám phá các nhóm hoạt động Công tác xã hội thường niên tại Trường Đại học Đồng Tháp."}
            </p>
          </div>

          <Button
            asChild
            className="border-brand-blue bg-brand-blue text-brand-white hover:border-brand-blue-dark hover:bg-brand-blue-dark"
          >
            <Link href={isAuthenticated ? "/activities" : "/login"}>
              {isAuthenticated ? "Xem tất cả hoạt động" : "Đăng nhập xem lịch mở"}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>

        {isAuthenticated ? (
          loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <Card key={n} className="space-y-3 overflow-hidden bg-brand-white p-4">
                  <Skeleton className="h-28 w-full rounded-md" />
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-9 w-full" />
                </Card>
              ))}
            </div>
          ) : liveItems.length === 0 ? (
            <Card className="bg-brand-white">
              <EmptyState
                icon={<CalendarDays />}
                title="Chưa có hoạt động nào được công bố"
                description="Ban tổ chức sẽ sớm cập nhật lịch hoạt động CTXH mới cho học kỳ hiện tại."
                action={
                  <Button asChild variant="outline">
                    <Link href="/activities">Mở trang danh sách hoạt động</Link>
                  </Button>
                }
              />
            </Card>
          ) : (
            <Carousel
              slidesPerView={{ base: 1, sm: 2, lg: 3 }}
              opts={{ align: "start" }}
              aria-label="Danh sách hoạt động CTXH mới nhất"
              className="space-y-4"
            >
              <CarouselContent>
                {liveItems.map((activity) => (
                  <CarouselItem key={activity.id} className="flex">
                    <LiveActivityCard activity={activity} />
                  </CarouselItem>
                ))}
              </CarouselContent>
              {liveItems.length > 1 && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <CarouselDots />
                  <div className="ml-auto flex items-center gap-2">
                    <CarouselPrevious />
                    <CarouselNext />
                  </div>
                </div>
              )}
            </Carousel>
          )
        ) : (
          <Tabs value={categoryTab} onValueChange={setCategoryTab} className="space-y-4">
            <TabsList variant="contained" className="w-fit bg-brand-white">
              <TabsTrigger value="all">Tất cả ({LANDING_PREVIEW_ACTIVITIES.length})</TabsTrigger>
              <TabsTrigger value="environment">Môi trường</TabsTrigger>
              <TabsTrigger value="community">An sinh cộng đồng</TabsTrigger>
              <TabsTrigger value="support">Hỗ trợ sinh viên</TabsTrigger>
            </TabsList>
            <TabsContent value={categoryTab}>
              <Carousel
                key={categoryTab}
                slidesPerView={{ base: 1, sm: 2, lg: 3 }}
                opts={{ align: "start" }}
                aria-label="Chương trình CTXH tiêu biểu"
                className="space-y-4"
              >
                <CarouselContent>
                  {filteredPreview.map((item) => (
                    <CarouselItem key={item.id} className="flex">
                      <PreviewActivityCard item={item} />
                    </CarouselItem>
                  ))}
                </CarouselContent>
                {filteredPreview.length > 1 && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <CarouselDots />
                    <div className="ml-auto flex items-center gap-2">
                      <CarouselPrevious />
                      <CarouselNext />
                    </div>
                  </div>
                )}
              </Carousel>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </section>
  )
})
