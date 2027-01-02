import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Đổi mật khẩu lần đầu",
  description:
    "Thiết lập mật khẩu bảo mật mới cho lần đăng nhập đầu tiên vào hệ thống Công tác Xã hội Trường Đại học Đồng Tháp.",
}

export default function ForceChangePasswordLayout({ children }: { children: React.ReactNode }) {
  return children
}
