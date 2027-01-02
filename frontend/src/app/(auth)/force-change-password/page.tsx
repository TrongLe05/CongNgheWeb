"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { CTXH_AUTH_BRAND } from "@/components/auth/auth-brand"
import { ChangePasswordPage, defaultPasswordRules } from "@/components/blocks/auth"

export default function ForceChangePasswordPage() {
  const router = useRouter()
  const { user, isLoading, changePassword, logout } = useAuth()

  const [error, setError] = React.useState<string | undefined>(undefined)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  React.useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login")
    }
  }, [isLoading, user, router])

  const handleSubmit = React.useCallback(
    async ({ current, password }: { current: string; password: string }) => {
      setError(undefined)
      setIsSubmitting(true)
      try {
        await changePassword(current, password, password)
        router.replace("/")
      } catch (err) {
        setError(err instanceof ApiError ? err.problem.detail || err.message : "Không thể đổi mật khẩu.")
      } finally {
        setIsSubmitting(false)
      }
    },
    [changePassword, router],
  )

  return (
    <ChangePasswordPage
      {...CTXH_AUTH_BRAND}
      reason="first-login"
      username={user ? `${user.fullName} (${user.email})` : undefined}
      rules={defaultPasswordRules}
      submitting={isSubmitting}
      error={error}
      onSubmit={(v) => void handleSubmit(v)}
      onSignOut={() => void logout()}
    />
  )
}
