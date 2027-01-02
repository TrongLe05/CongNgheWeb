import { Suspense } from "react"
import type { Metadata, Viewport } from "next"
import { Inter, JetBrains_Mono } from "next/font/google"
import { UiProvider } from "@/lib/ui-config"
import { AuthProvider } from "@/contexts/auth-context"
import "./globals.css"

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
  display: "swap",
})

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "vietnamese"],
  display: "swap",
})

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2356a7" },
    { media: "(prefers-color-scheme: dark)", color: "#1a4282" },
  ],
}

export const metadata: Metadata = {
  title: {
    default: "Cổng Quản lý Công tác Xã hội — Trường Đại học Đồng Tháp",
    template: "%s | Cổng CTXH — DTHU",
  },
  description:
    "Hệ thống quản lý, tra cứu, đăng ký, điểm danh GPS và theo dõi tiến độ tích lũy tối thiểu 8.0 ngày Công tác xã hội của sinh viên Trường Đại học Đồng Tháp.",
  applicationName: "Cổng CTXH DTHU",
  keywords: [
    "Công tác xã hội",
    "CTXH",
    "Trường Đại học Đồng Tháp",
    "DTHU",
    "điểm danh GPS",
    "sinh viên",
  ],
  icons: {
    icon: "/logokonen.png",
    apple: "/logokonen.png",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "Cổng Công tác Xã hội — DTHU",
    title: "Cổng Quản lý Công tác Xã hội — Trường Đại học Đồng Tháp",
    description:
      "Tra cứu lịch hoạt động CTXH, đăng ký trực tuyến, điểm danh GPS minh bạch và theo dõi sổ cái tích lũy 8.0 ngày xét tốt nghiệp.",
  },
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col overflow-x-clip bg-frame text-foreground">
        <UiProvider>
          <Suspense fallback={null}>
            <AuthProvider>{children}</AuthProvider>
          </Suspense>
        </UiProvider>
      </body>
    </html>
  )
}
