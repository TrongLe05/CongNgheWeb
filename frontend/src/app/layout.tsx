import { Suspense } from "react"
import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { UiProvider } from "@/lib/ui-config"
import { AuthProvider } from "@/contexts/auth-context"
import "./globals.css"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: "Quản lý hoạt động công tác xã hội — DTHU",
  description: "Hệ thống quản lý, đăng ký, điểm danh và theo dõi ngày Công tác xã hội sinh viên.",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-frame text-foreground">
        <UiProvider>
          <Suspense fallback={null}>
            <AuthProvider>{children}</AuthProvider>
          </Suspense>
        </UiProvider>
      </body>
    </html>
  )
}
