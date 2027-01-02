import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Đăng nhập hệ thống",
  description:
    "Đăng nhập Cổng Quản lý Công tác Xã hội Trường Đại học Đồng Tháp bằng Email hoặc Mã số sinh viên (MSSV).",
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children
}
