"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, CalendarDays, LogIn, UserCheck } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { Button } from "@/components/ui/button"

export const LandingCtaBand = React.memo(function LandingCtaBand() {
  const { isAuthenticated } = useAuth()

  return (
    <section aria-labelledby="cta-heading" className="bg-brand-white">
      <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-brand-blue-dark bg-brand-blue p-7 text-brand-white shadow-sm lg:flex-row lg:items-center lg:p-10">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-white px-3 py-0.5 text-caption font-semibold text-brand-blue">
              <span className="size-2 rounded-full bg-brand-sky" aria-hidden />
              Cổng Công tác Xã hội · DTHU
            </span>
            <h2 id="cta-heading" className="m-0 text-heading font-bold tracking-tight text-brand-white">
              Sẵn sàng bắt đầu lộ trình tích lũy 8.0 ngày CTXH?
            </h2>
            <p className="m-0 text-lead leading-relaxed text-brand-ice">
              Đăng nhập bằng tài khoản sinh viên hoặc cán bộ Trường Đại học Đồng Tháp để xem lịch hoạt động
              mới nhất và theo dõi Sổ cái tích lũy của bạn.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {isAuthenticated ? (
              <>
                <Button
                  asChild
                  size="lg"
                  className="border-brand-red bg-brand-red text-brand-white hover:border-brand-red-hover hover:bg-brand-red-hover"
                >
                  <Link href="/activities">
                    <CalendarDays aria-hidden />
                    Xem hoạt động ngay
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-brand-ice/75 bg-transparent text-brand-white hover:border-brand-white hover:bg-brand-blue-dark hover:text-brand-white"
                >
                  <Link href="/profile">
                    <UserCheck aria-hidden />
                    Mở Sổ cái CTXH
                  </Link>
                </Button>
              </>
            ) : (
              <>
                <Button
                  asChild
                  size="lg"
                  className="border-brand-red bg-brand-red text-brand-white hover:border-brand-red-hover hover:bg-brand-red-hover"
                >
                  <Link href="/login">
                    <LogIn aria-hidden />
                    Đăng nhập hệ thống
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-brand-ice/75 bg-transparent text-brand-white hover:border-brand-white hover:bg-brand-blue-dark hover:text-brand-white"
                >
                  <a href="#hoat-dong">Xem chương trình tiêu biểu</a>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
})
