"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { Banner } from "@/components/ui/banner"
import { Button } from "@/components/ui/button"

export const LandingAnnouncement = React.memo(function LandingAnnouncement() {
  const { isAuthenticated } = useAuth()

  return (
    <Banner
      variant="info"
      dismissible
      icon={null}
      className="border-b border-brand-blue/15 bg-brand-ice text-brand-blue"
      action={
        <Button
          asChild
          className="border-brand-blue bg-brand-blue text-brand-white hover:border-brand-blue-dark hover:bg-brand-blue-dark"
        >
          <Link href={isAuthenticated ? "/activities" : "/login"}>
            {isAuthenticated ? "Xem lịch ngay" : "Đăng nhập"}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      }
    >
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-full bg-brand-red px-2.5 py-0.5 text-micro font-semibold text-brand-white">
          Thông báo CTXH
        </span>
        <span className="text-small font-medium text-brand-blue">
          Sinh viên hệ chính quy cần tích lũy tối thiểu{" "}
          <strong className="font-bold">8.0 ngày Công tác xã hội</strong> toàn khóa để đủ điều kiện xét tốt nghiệp.
        </span>
      </div>
    </Banner>
  )
})
