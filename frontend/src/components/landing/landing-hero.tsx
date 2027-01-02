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
  ShieldCheck,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { Button } from "@/components/ui/button"

const MILESTONE_SEGMENTS = [
  { label: "Năm 1", target: "2.0 ngày", filled: true },
  { label: "Năm 2", target: "4.0 ngày", filled: true },
  { label: "Năm 3", target: "6.0 ngày", filled: true },
  { label: "Tốt nghiệp", target: "8.0 ngày", filled: false },
] as const

export const LandingHero = React.memo(function LandingHero() {
  const { isAuthenticated, canAccessAdmin } = useAuth()

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden border-b-[4px] border-brand-sky bg-brand-blue text-brand-white"
    >
      {/* Subtle architectural brand grid motif (flat vector lines, ZERO gradients) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 h-full w-[520px] text-brand-white/[0.06]"
        viewBox="0 0 520 520"
        fill="none"
      >
        <path d="M520 0V520M440 0V520M360 0V520M280 0V520M200 0V520M120 0V520" stroke="currentColor" strokeWidth="1" />
        <path d="M0 80H520M0 160H520M0 240H520M0 320H520M0 400H520M0 480H520" stroke="currentColor" strokeWidth="1" />
        <circle cx="440" cy="120" r="140" stroke="currentColor" strokeWidth="2" />
      </svg>

      <div className="relative mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-center">
          {/* Left: Institutional Value Proposition & Primary Actions */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-white px-3.5 py-1.5 text-caption font-semibold text-brand-blue shadow-sm">
              <span className="size-2.5 rounded-full bg-brand-red" aria-hidden />
              Trường Đại học Đồng Tháp · Cổng CTXH Sinh viên
            </div>

            <div className="space-y-4">
              <h1
                id="hero-heading"
                className="m-0 text-display font-extrabold tracking-tight text-brand-white"
              >
                Quản lý &amp; Tích lũy ngày Công tác xã hội trực tuyến
              </h1>

              <p className="m-0 max-w-[58ch] text-lead leading-relaxed text-brand-ice">
                Tra cứu lịch hoạt động theo Khoa và học kỳ, đăng ký tham gia tức thì, điểm danh GPS
                minh bạch và theo dõi sổ cái tích lũy tối thiểu{" "}
                <strong className="rounded bg-brand-white px-1.5 py-0.5 font-bold text-brand-blue">
                  8.0 ngày Công tác xã hội
                </strong>{" "}
                phục vụ xét tốt nghiệp.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!isAuthenticated ? (
                <Button
                  asChild
                  size="lg"
                  className="border-brand-red bg-brand-red text-brand-white hover:border-brand-red-hover hover:bg-brand-red-hover"
                >
                  <Link href="/login">
                    <LogIn aria-hidden />
                    Đăng nhập ngay
                  </Link>
                </Button>
              ) : (
                <Button
                  asChild
                  size="lg"
                  className="border-brand-red bg-brand-red text-brand-white hover:border-brand-red-hover hover:bg-brand-red-hover"
                >
                  <Link href="/activities">
                    <CalendarDays aria-hidden />
                    Khám phá hoạt động
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              )}

              {isAuthenticated && canAccessAdmin && (
                <Button
                  asChild
                  size="lg"
                  className="border-brand-sky-hover bg-brand-sky-hover text-brand-white hover:border-brand-blue-dark hover:bg-brand-blue-dark"
                >
                  <Link href="/admin">
                    <Shield aria-hidden />
                    Không gian Quản trị
                  </Link>
                </Button>
              )}

              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-brand-ice/75 bg-transparent text-brand-white hover:border-brand-white hover:bg-brand-blue-dark hover:text-brand-white"
              >
                <a href="#quy-trinh">Xem quy trình 4 bước</a>
              </Button>
            </div>

            {/* Compact Institutional Trust Strip */}
            <ul className="m-0 flex flex-wrap gap-x-6 gap-y-2 border-t border-brand-ice/25 pt-5 list-none p-0 text-small text-brand-ice">
              <li className="inline-flex items-center gap-2">
                <ShieldCheck className="size-4 shrink-0 text-brand-white" aria-hidden />
                <span>Tài khoản chính thức @dthu.edu.vn / MSSV</span>
              </li>
              <li className="inline-flex items-center gap-2">
                <MapPin className="size-4 shrink-0 text-brand-white" aria-hidden />
                <span>Điểm danh GPS Geofence chuẩn xác</span>
              </li>
            </ul>
          </div>

          {/* Right: Editorial White Graduation Milestone Card */}
          <div className="rounded-xl border border-brand-ice bg-brand-white p-6 text-foreground shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-control font-bold text-brand-red">
                <Award className="size-5 shrink-0" aria-hidden />
                Định mức xét tốt nghiệp
              </span>
              <span className="rounded-full bg-brand-ice px-2.5 py-0.5 font-mono text-micro font-bold text-brand-blue">
                DTHU · CTXH
              </span>
            </div>

            <div className="mt-4 border-y border-brand-ice py-4">
              <div className="flex items-baseline gap-2">
                <span className="text-display font-extrabold tracking-tight text-brand-blue tabular-nums">
                  8.0
                </span>
                <span className="text-title font-bold text-brand-blue">ngày CTXH</span>
              </div>
              <p className="m-0 mt-1.5 text-small text-muted-foreground">
                Lộ trình tích lũy khuyến nghị xuyên suốt 4 năm học
              </p>

              {/* 4-Year Visual Milestone Bar (flat solid brand segments) */}
              <div className="mt-3.5 grid grid-cols-4 gap-1.5" aria-hidden="true">
                {MILESTONE_SEGMENTS.map((seg, idx) => (
                  <div key={seg.label} className="space-y-1">
                    <div
                      className={
                        idx < 3
                          ? idx === 0
                            ? "h-2 rounded-full bg-brand-blue"
                            : "h-2 rounded-full bg-brand-sky"
                          : "h-2 rounded-full bg-brand-red"
                      }
                    />
                    <span className="block text-center text-micro font-medium text-muted-foreground">
                      {seg.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <ul className="m-0 mt-4 list-none space-y-2.5 p-0 text-small text-foreground">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-sky" aria-hidden />
                <span>Ghi nhận tự động theo bội số 0.5 ngày / buổi</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-sky" aria-hidden />
                <span>Xác thực hiện trường GPS &amp; minh chứng ảnh</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-sky" aria-hidden />
                <span>Tra cứu Sổ cái CTXH &amp; tiến độ mọi lúc</span>
              </li>
            </ul>

            <Button
              asChild
              size="default"
              className="mt-5 w-full border-brand-blue bg-brand-blue text-brand-white hover:border-brand-blue-dark hover:bg-brand-blue-dark"
            >
              <Link href={isAuthenticated ? "/profile" : "/login"}>
                {isAuthenticated ? "Kiểm tra Sổ cái của tôi" : "Đăng nhập để xem tiến độ"}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
})
