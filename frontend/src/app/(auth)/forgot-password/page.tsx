"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, CircleCheck, KeyRound, Lock, Mail, ShieldCheck } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { apiClient, ApiError } from "@/lib/api-client"
import { CTXH_AUTH_BRAND } from "@/components/auth/auth-brand"
import {
  AuthError,
  AuthField,
  AuthLayout,
  AuthLink,
  AuthSubmit,
  PasswordStrength,
  defaultPasswordRules,
  evaluatePassword,
  useCountdown,
} from "@/components/blocks/auth"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"

export default function ForgotPasswordPage() {
  const router = useRouter()
  const { isAuthenticated, isLoading } = useAuth()

  const [step, setStep] = React.useState<"email" | "reset" | "done">("email")
  const [email, setEmail] = React.useState("")
  const [otpCode, setOtpCode] = React.useState("")
  const [newPassword, setNewPassword] = React.useState("")
  const [confirmNewPassword, setConfirmNewPassword] = React.useState("")

  const [emailTouched, setEmailTouched] = React.useState(false)
  const [resetTouched, setResetTouched] = React.useState(false)
  const [infoMessage, setInfoMessage] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | undefined>(undefined)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [resendLeft, restartResend] = useCountdown(60, false)

  React.useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace("/profile")
    }
  }, [isAuthenticated, isLoading, router])

  const emailErr =
    emailTouched && (!email.trim() || !email.includes("@"))
      ? "Vui lòng nhập địa chỉ email hợp lệ"
      : undefined

  const passwordValid = evaluatePassword(newPassword, defaultPasswordRules).valid
  const otpErr = resetTouched && otpCode.trim().length < 6 ? "Vui lòng nhập đủ 6 chữ số OTP" : undefined
  const passErr =
    resetTouched && !passwordValid ? "Mật khẩu chưa đạt đủ yêu cầu bảo mật bên dưới" : undefined
  const confirmErr =
    resetTouched && confirmNewPassword !== newPassword ? "Mật khẩu nhập lại không khớp" : undefined

  async function requestOtp(targetEmail: string) {
    setError(undefined)
    setInfoMessage(null)
    setIsSubmitting(true)
    try {
      const res = await apiClient.post<{ message: string }>(
        "/auth/forgot-password/otp",
        { email: targetEmail },
        { skipAuth: true },
      )
      setInfoMessage(res.message)
      setStep("reset")
      restartResend(60)
    } catch (err) {
      setError(err instanceof ApiError ? err.problem.detail || err.message : "Không thể gửi mã OTP.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleSendOtp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setEmailTouched(true)
    const trimmed = email.trim()
    if (!trimmed || !trimmed.includes("@")) return
    await requestOtp(trimmed)
  }

  async function handleResetPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setResetTouched(true)
    setError(undefined)

    if (otpCode.trim().length < 6 || !passwordValid || newPassword !== confirmNewPassword) {
      return
    }

    setIsSubmitting(true)
    try {
      const res = await apiClient.post<{ message: string }>(
        "/auth/reset-password",
        {
          email: email.trim(),
          otpCode: otpCode.trim(),
          newPassword,
          confirmNewPassword,
        },
        { skipAuth: true },
      )
      setInfoMessage(res.message)
      setStep("done")
    } catch (err) {
      setError(err instanceof ApiError ? err.problem.detail || err.message : "Không thể đặt lại mật khẩu.")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (step === "done") {
    return (
      <AuthLayout
        {...CTXH_AUTH_BRAND}
        icon={<CircleCheck />}
        tone="success"
        title="Đã đặt lại mật khẩu"
        subtitle={
          infoMessage ||
          "Mật khẩu mới đã được cập nhật. Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ."
        }
      >
        <div className="grid gap-3.5">
          <AuthSubmit type="button" onClick={() => router.replace("/login")}>
            Đăng nhập ngay
          </AuthSubmit>
        </div>
      </AuthLayout>
    )
  }

  if (step === "reset") {
    return (
      <AuthLayout
        {...CTXH_AUTH_BRAND}
        icon={<ShieldCheck />}
        title="Xác thực OTP & Đặt mật khẩu mới"
        subtitle={
          <>
            Nhập mã OTP 6 chữ số đã gửi đến{" "}
            <b className="font-semibold text-foreground">{email.trim()}</b> (hiệu lực 5 phút) và thiết
            lập mật khẩu mới.
          </>
        }
      >
        <form noValidate onSubmit={(e) => void handleResetPassword(e)} className="grid gap-4">
          {infoMessage && (
            <p className="m-0 rounded-lg border border-success/25 bg-success/10 px-3.5 py-2.5 text-small font-medium text-success">
              {infoMessage}
            </p>
          )}
          <AuthError>{error}</AuthError>

          <div>
            <label htmlFor="forgot-otp" className="mb-1.5 block text-body font-semibold text-foreground">
              Mã OTP (6 chữ số)
            </label>
            <InputOTP
              id="forgot-otp"
              maxLength={6}
              value={otpCode}
              onChange={setOtpCode}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-invalid={otpErr ? true : undefined}
              disabled={isSubmitting}
              containerClassName="justify-between"
            >
              <InputOTPGroup className="w-full justify-between gap-2 *:data-[slot=input-otp-slot]:h-12 *:data-[slot=input-otp-slot]:flex-1 *:data-[slot=input-otp-slot]:rounded-md *:data-[slot=input-otp-slot]:border">
                {Array.from({ length: 6 }, (_, i) => (
                  <InputOTPSlot key={i} index={i} />
                ))}
              </InputOTPGroup>
            </InputOTP>
            {otpErr && (
              <p role="alert" className="m-0 mt-1 text-caption font-medium text-brand-red">
                {otpErr}
              </p>
            )}
          </div>

          <AuthField
            id="forgot-new-password"
            type="password"
            label="Mật khẩu mới"
            placeholder="Nhập mật khẩu mới"
            icon={<Lock />}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            error={passErr}
            disabled={isSubmitting}
          />

          <PasswordStrength password={newPassword} rules={defaultPasswordRules} />

          <AuthField
            id="forgot-confirm-password"
            type="password"
            label="Nhập lại mật khẩu mới"
            placeholder="Nhập lại mật khẩu mới"
            icon={<Lock />}
            autoComplete="new-password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            error={confirmErr}
            disabled={isSubmitting}
          />

          <AuthSubmit disabled={isSubmitting}>
            {isSubmitting ? "Đang xử lý..." : "Đặt lại mật khẩu"}
          </AuthSubmit>

          <div className="flex flex-wrap items-center justify-between gap-2 text-body">
            <AuthLink
              disabled={resendLeft > 0 || isSubmitting}
              onClick={() => void requestOtp(email.trim())}
            >
              {resendLeft > 0 ? `Gửi lại mã sau ${resendLeft}s` : "Gửi lại mã OTP"}
            </AuthLink>
            <AuthLink
              disabled={isSubmitting}
              onClick={() => {
                setStep("email")
                setError(undefined)
                setResetTouched(false)
              }}
            >
              Đổi email khác
            </AuthLink>
          </div>
        </form>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      {...CTXH_AUTH_BRAND}
      icon={<KeyRound />}
      title="Quên mật khẩu"
      subtitle="Nhập email tài khoản DTHU, hệ thống sẽ gửi mã OTP 6 chữ số (hiệu lực 5 phút) để bạn đặt lại mật khẩu."
    >
      <form noValidate onSubmit={(e) => void handleSendOtp(e)} className="grid gap-4">
        <AuthError>{error}</AuthError>
        <AuthField
          id="forgot-email"
          type="email"
          label="Email tài khoản"
          icon={<Mail />}
          autoComplete="email"
          placeholder="sv@dthu.edu.vn"
          hint="Giới hạn tối đa 5 yêu cầu mỗi phút để đảm bảo an toàn."
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailErr}
          disabled={isSubmitting}
        />
        <AuthSubmit disabled={isSubmitting}>
          {isSubmitting ? "Đang gửi mã OTP..." : "Gửi mã xác thực OTP"}
        </AuthSubmit>
        <div className="text-center">
          <AuthLink onClick={() => router.push("/login")} className="inline-flex items-center gap-1.5">
            <ArrowLeft aria-hidden className="size-4" />
            Quay lại đăng nhập
          </AuthLink>
        </div>
      </form>
    </AuthLayout>
  )
}
