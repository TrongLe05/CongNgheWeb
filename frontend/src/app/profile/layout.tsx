import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Hồ sơ cá nhân & Sổ cái CTXH",
  description:
    "Quản lý thông tin liên hệ, bảo mật tài khoản và theo dõi tiến độ tích lũy tối thiểu 8.0 ngày Công tác xã hội của sinh viên.",
}

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children
}
