"use client"

import * as React from "react"
import Link from "next/link"
import {
  Award,
  CalendarDays,
  CheckCircle2,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Shield,
  UserCircle2,
  Users,
  X,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

const FEATURED_PLACEHOLDER_ACTIVITIES = [
  {
    id: "preview-1",
    title: "Chiến dịch Mùa hè xanh — Vệ sinh khuôn viên trường",
    category: "Tình nguyện môi trường",
    days: "1.0 ngày CTXH",
    location: "Khuôn viên Trường Đại học Đồng Tháp",
    date: "Đang cập nhật từ Plan 4",
    status: "Sắp mở đăng ký",
  },
  {
    id: "preview-2",
    title: "Hiến máu nhân đạo đợt 1 năm học",
    category: "An sinh cộng đồng",
    days: "1.5 ngày CTXH",
    location: "Hội trường H1 — DTHU",
    date: "Đang cập nhật từ Plan 4",
    status: "Sắp mở đăng ký",
  },
  {
    id: "preview-3",
    title: "Tập huấn kỹ năng công tác xã hội và hỗ trợ tân sinh viên",
    category: "Hỗ trợ sinh viên",
    days: "0.5 ngày CTXH",
    location: "Nhà học B1 — DTHU",
    date: "Đang cập nhật từ Plan 4",
    status: "Sắp mở đăng ký",
  },
]

export default function HomePage() {
  const { user, isAuthenticated, canAccessAdmin, logout } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)

  return (
    <div className="min-h-screen flex flex-col bg-frame text-foreground">
      {/* Top Navigation Bar — Flat DTHU Navy (NO Gradient) */}
      <header className="sticky top-0 z-chrome border-b border-sidebar-border bg-dthu-navy text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight text-white">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-dthu-gold text-dthu-navy-dark font-bold">
              CTXH
            </span>
            <span className="text-lead leading-tight">
              Quản lý hoạt động công tác xã hội
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-control font-medium">
            <Link href="/" className="text-white hover:underline">
              Trang chủ
            </Link>
            <Link href="/activities" className="text-sidebar-foreground hover:text-white">
              Hoạt động
            </Link>
            <a href="#quy-dinh" className="text-sidebar-foreground hover:text-white">
              Quy định 8.0 ngày
            </a>
            {isAuthenticated && (
              <Link href={canAccessAdmin ? "/admin" : "/"} className="text-sidebar-foreground hover:text-white">
                Hồ sơ
              </Link>
            )}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-2.5">
            {isAuthenticated && user ? (
              <>
                {canAccessAdmin && (
                  <Button asChild size="sm" variant="secondary">
                    <Link href="/admin">
                      <Shield />
                      Trang quản trị
                    </Link>
                  </Button>
                )}
                <div className="flex items-center gap-2 rounded-md bg-dthu-navy-dark px-3 py-1.5 text-small">
                  <UserCircle2 className="size-4 text-dthu-gold" />
                  <span className="max-w-[160px] truncate font-medium">{user.fullName}</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void logout()}
                  className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
                >
                  <LogOut />
                  Đăng xuất
                </Button>
              </>
            ) : (
              <Button asChild size="sm" variant="secondary">
                <Link href="/login">
                  <LogIn />
                  Đăng nhập
                </Link>
              </Button>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            className="inline-flex md:hidden size-10 items-center justify-center rounded-md text-white hover:bg-white/10"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Mở menu điều hướng"
          >
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-sidebar-border bg-dthu-navy-dark px-4 py-3 md:hidden space-y-3">
            <nav className="flex flex-col gap-2 text-control">
              <Link href="/" className="py-1 text-white font-medium" onClick={() => setMobileMenuOpen(false)}>
                Trang chủ
              </Link>
              <a
                href="#hoat-dong"
                className="py-1 text-sidebar-foreground"
                onClick={() => setMobileMenuOpen(false)}
              >
                Hoạt động nổi bật
              </a>
              <a
                href="#quy-dinh"
                className="py-1 text-sidebar-foreground"
                onClick={() => setMobileMenuOpen(false)}
              >
                Quy định 8.0 ngày CTXH
              </a>
            </nav>
            <Separator className="bg-sidebar-border" />
            <div className="flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <div className="text-small text-sidebar-foreground">
                    Xin chào, <strong className="text-white">{user.fullName}</strong>
                  </div>
                  {canAccessAdmin && (
                    <Button asChild size="sm" variant="secondary" className="w-full">
                      <Link href="/admin" onClick={() => setMobileMenuOpen(false)}>
                        <Shield />
                        Vào trang Quản trị
                      </Link>
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      void logout()
                    }}
                    className="w-full border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
                  >
                    <LogOut />
                    Đăng xuất
                  </Button>
                </>
              ) : (
                <Button asChild size="sm" variant="secondary" className="w-full">
                  <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                    <LogIn />
                    Đăng nhập
                  </Link>
                </Button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8">
        {/* Hero / Regulation Banner — Flat solid card (NO Gradient) */}
        <section
          id="quy-dinh"
          className="rounded-xl border border-border bg-card p-6 md:p-8 shadow-sm"
        >
          <div className="grid gap-6 md:grid-cols-[1fr_280px] md:items-center">
            <div className="space-y-3">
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
              <div className="flex flex-wrap gap-3 pt-2">
                {!isAuthenticated ? (
                  <Button asChild>
                    <Link href="/login">
                      <LogIn />
                      Đăng nhập ngay
                    </Link>
                  </Button>
                ) : canAccessAdmin ? (
                  <Button asChild>
                    <Link href="/admin">
                      <Shield />
                      Mở Không gian Quản trị
                    </Link>
                  </Button>
                ) : null}
                <Button asChild variant="outline">
                  <a href="#hoat-dong">Xem hoạt động nổi bật</a>
                </Button>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-secondary p-4 space-y-3">
              <div className="flex items-center gap-2 text-primary font-semibold">
                <Award className="size-5" />
                <span>Mốc chuẩn tốt nghiệp</span>
              </div>
              <div className="text-display font-bold text-dthu-navy">8.0 ngày</div>
              <ul className="space-y-1.5 text-small text-muted-foreground">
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
        </section>

        {/* Featured Activities Section */}
        <section id="hoat-dong" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-title font-bold text-foreground">Hoạt động nổi bật</h2>
              <p className="text-small text-muted-foreground">
                Danh sách hoạt động thực tế sẽ được đồng bộ trực tiếp từ phân hệ Quản lý hoạt động (Plan 4).
              </p>
            </div>
            <Badge variant="outline">
              <Users className="size-3" />
              Cập nhật theo học kỳ
            </Badge>
          </div>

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
                    <Link href={isAuthenticated ? "#hoat-dong" : "/login"}>
                      {isAuthenticated ? "Xem chi tiết (Plan 4)" : "Đăng nhập để đăng ký"}
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-5 text-center text-caption text-muted-foreground">
        <div className="mx-auto max-w-6xl px-4">
          Hệ thống Quản lý Hoạt động Công tác Xã hội — Trường Đại học Đồng Tháp
        </div>
      </footer>
    </div>
  )
}
