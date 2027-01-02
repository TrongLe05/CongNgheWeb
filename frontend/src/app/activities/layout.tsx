import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Danh sách hoạt động CTXH",
  description:
    "Tra cứu, lọc theo Khoa, học kỳ, trạng thái và đăng ký tham gia các hoạt động Công tác xã hội tại Trường Đại học Đồng Tháp.",
}

export default function ActivitiesLayout({ children }: { children: React.ReactNode }) {
  return children
}
