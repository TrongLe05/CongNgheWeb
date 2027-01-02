"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { CTXH_AUTH_BRAND, CTXH_AUTH_FEATURES } from "@/components/auth/auth-brand"
import { LoginPage as DthuLoginPage } from "@/components/blocks/dashboard"

export default function LoginPage() {
  const router = useRouter()
  const { login } = useAuth()

  const [apiError, setApiError] = React.useState<string | undefined>(undefined)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const handleSubmit = React.useCallback(
    async ({ username, password }: { username: string; password: string; remember: boolean }) => {
      setApiError(undefined)
      setIsSubmitting(true)
      try {
        const result = await login(username, password)
        if (result.mustChangePassword) {
          router.replace("/force-change-password")
        } else {
          router.replace("/")
        }
      } catch (err) {
        if (err instanceof ApiError) {
          setApiError(err.problem.detail || err.message)
        } else {
          setApiError("Không thể kết nối đến máy chủ. Vui lòng thử lại.")
        }
      } finally {
        setIsSubmitting(false)
      }
    },
    [login, router],
  )

  return (
    <DthuLoginPage
      brand={CTXH_AUTH_BRAND.brand}
      org={CTXH_AUTH_BRAND.org}
      headline={CTXH_AUTH_BRAND.headline!}
      description={CTXH_AUTH_BRAND.description}
      features={CTXH_AUTH_FEATURES}
      footer={CTXH_AUTH_BRAND.footer}
      title="Đăng nhập hệ thống"
      subtitle="Sử dụng tài khoản Email (@dthu.edu.vn) hoặc Mã số sinh viên do Nhà trường cấp."
      usernameLabel="Email hoặc MSSV"
      usernamePlaceholder="Ví dụ: 0023412345 hoặc sv@dthu.edu.vn"
      submitting={isSubmitting}
      error={apiError}
      supportText="Quay lại cổng thông tin công khai?"
      supportLinkLabel="← Về Trang chủ"
      onSubmit={(v) => void handleSubmit(v)}
      onForgot={() => router.push("/forgot-password")}
      onSupport={() => router.push("/")}
    />
  )
}
