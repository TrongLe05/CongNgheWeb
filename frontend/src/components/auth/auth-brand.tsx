"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { Award, CalendarDays, MapPin, ShieldCheck } from "lucide-react"
import type { AuthBrandProps } from "@/components/blocks/auth"

export function AuthBrandHeader() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-10 items-center gap-3 text-foreground no-underline transition-opacity hover:opacity-90"
    >
      <Image
        src="/logokonen.png"
        alt="Logo Trường Đại học Đồng Tháp"
        width={42}
        height={42}
        priority
        className="size-10 shrink-0 rounded-full border border-brand-ice bg-brand-white object-contain p-0.5"
      />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-lead font-bold text-brand-blue">Cổng Công tác Xã hội</span>
        <span className="block truncate text-caption text-muted-foreground">
          Trường Đại học Đồng Tháp (DTHU)
        </span>
      </span>
    </Link>
  )
}

export const CTXH_AUTH_FEATURES = [
  {
    icon: <CalendarDays />,
    title: "Tra cứu & đăng ký trực tuyến",
    description: "Lọc hoạt động theo Khoa, học kỳ, số ngày CTXH và hàng chờ tự động.",
  },
  {
    icon: <MapPin />,
    title: "Điểm danh GPS Geofence minh bạch",
    description: "Xác thực tại hiện trường kèm quy trình gửi minh chứng khi gặp sự cố.",
  },
  {
    icon: <Award />,
    title: "Sổ cái tích lũy 8.0 ngày xét tốt nghiệp",
    description: "Tự động cộng điểm theo bội số 0.5 ngày và tra cứu tiến độ mọi lúc.",
  },
  {
    icon: <ShieldCheck />,
    title: "Bảo mật & phân quyền chuẩn Nhà trường",
    description: "Sử dụng duy nhất tài khoản Email hoặc MSSV do DTHU cấp.",
  },
]

export const CTXH_AUTH_BRAND: AuthBrandProps = {
  brand: <AuthBrandHeader />,
  org: "TRƯỜNG ĐẠI HỌC ĐỒNG THÁP",
  headline: (
    <>
      Quản lý &amp; Tích lũy
      <span>Công tác Xã hội số</span>
    </>
  ),
  description:
    "Nền tảng thống nhất dành cho sinh viên, Ban tổ chức và cán bộ Khoa trong đăng ký, điểm danh và tổng hợp ngày Công tác xã hội.",
  features: CTXH_AUTH_FEATURES,
  footer: "© Trường Đại học Đồng Tháp · Phòng Công tác Sinh viên",
}
