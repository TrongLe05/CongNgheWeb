import * as React from "react"
import type { Metadata } from "next"
import { AdminShell } from "@/components/admin/admin-shell"

export const instant = false

export const metadata: Metadata = {
  title: {
    default: "Tổng quan Quản trị CTXH",
    template: "%s | Quản trị CTXH — DTHU",
  },
  description:
    "Không gian quản trị hoạt động Công tác xã hội, điểm danh GPS, báo cáo tích lũy, danh mục đào tạo, tài khoản và phân quyền hệ thống DTHU.",
  robots: {
    index: false,
    follow: false,
  },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>
}
