"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRight,
  Award,
  CalendarDays,
  CheckCircle2,
  LogIn,
  MapPin,
  Shield,
  Users,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { PortalFooter } from "@/components/layout/portal-footer"
import { PortalHeader } from "@/components/layout/portal-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHead } from "@/components/ui/page-chrome"
import { StatCard } from "@/components/ui/stat-card"

const FEATURED_PLACEHOLDER_ACTIVITIES = [
  {
    id: "preview-1",
    title: "Chiến dịch Mùa hè xanh — Vệ sinh khuôn viên trường",
    category: "Tình nguyện môi trường",
    days: "1.0 ngày CTXH",
    location: "Khuôn viên Trường Đại học Đồng Tháp",
    date: "Cập nhật theo lịch học kỳ",
    status: "Sắp mở đăng ký",
  },
  {
    id: "preview-2",
    title: "Hiến máu nhân đạo đợt 1 năm học",
    category: "An sinh cộng đồng",
    days: "1.5 ngày CTXH",
    location: "Hội trường H1 — DTHU",
    date: "Cập nhật theo lịch học kỳ",
    status: "Sắp mở đăng ký",
  },
  {
    id: "preview-3",
    title: "Tập huấn kỹ năng công tác xã hội và hỗ trợ tân sinh viên",
    category: "Hỗ trợ sinh viên",
    days: "0.5 ngày CTXH",
    location: "Nhà học B1 — DTHU",
    date: "Cập nhật theo lịch học kỳ",
    status: "Sắp mở đăng ký",
  },
]

export default function HomePage() {
  const { isAuthenticated, canAccessAdmin } = useAuth()

  return (
    <div className="min-h-screen flex flex-col bg-frame text-foreground">
      <PortalHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8">
        {/* Hero / Regulation Banner — Flat solid card (NO Gradient) */}
        <section
          id="quy-dinh"
          className="rounded-xl border border-border bg-card p-6 md:p-8 shadow-sm space-y-6"
        >
          <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:items-center">
            <div className="space-y-3.5">
              <Badge variant="info" dot>
                Trường Đại học Đồng Tháp
              </Badge>
              <h1 className="text-heading md:text-[28px] font-bold leading-tight text-foreground">
                Cổng quản lý hoạt động Công tác xã hội sinh viên
              </h1>
              <p className="text-base text-muted-foreground max-w-2xl">
                Tra cứu lịch hoạt động, đăng ký tham gia, điểm danh GPS minh bạch và theo dõi tiến độ
                tích lũy tối thiểu <strong className="text-foreground">8.0 ngày Công tác xã hội</strong>{" "}
                để đủ điều kiện xét tốt nghiệp.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                {!isAuthenticated ? (
                  <Button asChild>
                    <Link href="/login">
                      <LogIn />
                      Đăng nhập ngay
                    </Link>
                  </Button>
                ) : (
                  <Button asChild>
                    <Link href="/activities">
                      <CalendarDays />
                      Khám phá hoạt động
                      <ArrowRight />
                    </Link>
                  </Button>
                )}
                {isAuthenticated && canAccessAdmin && (
                  <Button asChild variant="outline">
                    <Link href="/admin">
                      <Shield />
                      Mở Không gian Quản trị
                    </Link>
                  </Button>
                )}
                <Button asChild variant="outline">
                  <a href="#hoat-dong">Xem hoạt động nổi bật</a>
                </Button>
              </div>
            </div>

            {/* Key Graduation Highlight Box */}
            <div className="rounded-xl border border-primary/20 bg-secondary p-5 space-y-3">
              <div className="flex items-center gap-2 text-primary font-semibold">
                <Award className="size-5" />
                <span>Mốc chuẩn xét tốt nghiệp</span>
              </div>
              <div className="text-display font-bold leading-none text-dthu-navy dark:text-primary">
                8.0 <span className="text-lead font-semibold text-muted-foreground">ngày</span>
              </div>
              <ul className="space-y-2 text-small text-muted-foreground pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-success shrink-0" />
                  <span>Ghi nhận chính xác đến 0.5 ngày</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-success shrink-0" />
                  <span>Điểm danh GPS & minh chứng số</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-success shrink-0" />
                  <span>Tra cứu sổ cái CTXH mọi lúc</span>
                </li>
              </ul>
            </div>
          </div>

          {/* DTHU Kit StatCard Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2 border-t border-border">
            <StatCard
              label="Định mức tốt nghiệp"
              value="8.0"
              unit="ngày"
              description="Áp dụng toàn khóa cho sinh viên chính quy"
              icon={<Award />}
              tone="primary"
            />
            <StatCard
              label="Đơn vị quy đổi"
              value="0.5"
              unit="ngày / buổi"
              description="Cộng tự động sau khi hoàn tất điểm danh"
              icon={<CheckCircle2 />}
              tone="success"
            />
            <StatCard
              label="Quy trình minh bạch"
              value="100%"
              unit="trực tuyến"
              description="Đăng ký, điểm danh GPS và tra cứu hồ sơ"
              icon={<Users />}
            />
          </div>
        </section>

        {/* Featured Activities Section */}
        <section id="hoat-dong" className="space-y-4">
          <PageHead
            title="Hoạt động nổi bật"
            description="Khám phá các chương trình Công tác xã hội tiêu biểu trong học kỳ hiện tại."
            actions={
              <Button asChild size="sm" variant="outline">
                <Link href={isAuthenticated ? "/activities" : "/login"}>
                  Xem tất cả hoạt động
                  <ArrowRight />
                </Link>
              </Button>
            }
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURED_PLACEHOLDER_ACTIVITIES.map((item) => (
              <Card key={item.id} className="justify-between">
                <div>
                  <CardHeader className="flex-col items-start gap-2">
                    <div className="flex w-full items-center justify-between gap-2">
                      <Badge variant="info">{item.category}</Badge>
                      <Badge variant="success">{item.days}</Badge>
                    </div>
                    <CardTitle className="text-lead leading-snug">{item.title}</CardTitle>
                    <CardDescription>{item.status}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-small text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <MapPin className="size-4 shrink-0 text-primary" />
                      <span>{item.location}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CalendarDays className="size-4 shrink-0 text-primary" />
                      <span>{item.date}</span>
                    </div>
                  </CardContent>
                </div>
                <CardFooter>
                  <Button variant="outline" size="sm" className="w-full" asChild>
                    <Link href={isAuthenticated ? "/activities" : "/login"}>
                      {isAuthenticated ? "Xem danh sách hoạt động" : "Đăng nhập để đăng ký"}
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <PortalFooter />
    </div>
  )
}
