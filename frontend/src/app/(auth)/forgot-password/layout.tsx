import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Quên mật khẩu",
  description:
    "Khôi phục mật khẩu tài khoản Cổng Công tác Xã hội Trường Đại học Đồng Tháp bằng mã xác thực OTP qua email.",
}

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return children
}
