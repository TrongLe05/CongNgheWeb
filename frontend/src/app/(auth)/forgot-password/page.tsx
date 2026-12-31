"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, CheckCircle2, KeyRound, Mail } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { apiClient, ApiError } from "@/lib/api-client"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

function getPasswordChecks(pw: string) {
  return [
    { label: "Ít nhất 8 ký tự", ok: pw.length >= 8 },
    { label: "Có ít nhất 1 chữ hoa (A-Z)", ok: /[A-Z]/.test(pw) },
    { label: "Có ít nhất 1 chữ thường (a-z)", ok: /[a-z]/.test(pw) },
    { label: "Có ít nhất 1 chữ số (0-9)", ok: /[0-9]/.test(pw) },
    { label: "Có ít nhất 1 ký tự đặc biệt", ok: /[^A-Za-z0-9\s]/.test(pw) },
  ]
}

export default function ForgotPasswordPage() {
  const router = useRouter()
  const { isAuthenticated, isLoading } = useAuth()
  const [step, setStep] = React.useState<1 | 2>(1)

  React.useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace("/profile")
    }
  }, [isAuthenticated, isLoading, router])
  const [email, setEmail] = React.useState("")
  const [otpCode, setOtpCode] = React.useState("")
  const [newPassword, setNewPassword] = React.useState("")
  const [confirmNewPassword, setConfirmNewPassword] = React.useState("")
  const [infoMessage, setInfoMessage] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const checks = getPasswordChecks(newPassword)

  async function handleSendOtp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setInfoMessage(null)

    if (!email.trim() || !email.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.")
      return
    }

    setIsSubmitting(true)
    try {
      const res = await apiClient.post<{ message: string }>(
        "/auth/forgot-password/otp",
        { email: email.trim() },
        { skipAuth: true },
      )
      setInfoMessage(res.message)
      setStep(2)
    } catch (err) {
      setError(err instanceof ApiError ? err.problem.detail || err.message : "Không thể gửi mã OTP.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleResetPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (!otpCode.trim()) {
      setError("Vui lòng nhập mã OTP 6 chữ số.")
      return
    }
    if (newPassword !== confirmNewPassword) {
      setError("Mật khẩu mới và xác nhận mật khẩu không khớp.")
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
      setTimeout(() => router.replace("/login"), 1200)
    } catch (err) {
      setError(err instanceof ApiError ? err.problem.detail || err.message : "Không thể đặt lại mật khẩu.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-frame px-4 py-10">
      <div className="w-full max-w-[440px] space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex size-12 items-center justify-center rounded-lg bg-dthu-navy text-white">
            <KeyRound className="size-6" />
          </div>
          <h1 className="text-heading font-bold text-foreground">Quên mật khẩu</h1>
          <p className="text-body text-muted-foreground">
            {step === 1
              ? "Bước 1/2: Nhập email để nhận mã OTP (hiệu lực 5 phút)"
              : "Bước 2/2: Nhập mã OTP và thiết lập mật khẩu mới"}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{step === 1 ? "Gửi mã xác thực OTP" : "Đặt lại mật khẩu mới"}</CardTitle>
            <CardDescription>
              {step === 1
                ? "Giới hạn tối đa 5 yêu cầu mỗi phút để đảm bảo an toàn"
                : `Mã OTP đã được gửi đến ${email}`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {infoMessage && (
              <Alert variant="success">
                <CheckCircle2 />
                <AlertDescription>{infoMessage}</AlertDescription>
              </Alert>
            )}

            {step === 1 ? (
              <form onSubmit={handleSendOtp} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email" required>
                    Email tài khoản
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="sv@dthu.edu.vn"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  <Mail />
                  {isSubmitting ? "Đang gửi OTP..." : "Gửi mã OTP"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} noValidate className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="otpCode" required>
                    Mã OTP (6 chữ số)
                  </Label>
                  <Input
                    id="otpCode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Nhập 6 chữ số OTP"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="newPassword" required>
                    Mật khẩu mới
                  </Label>
                  <Input
                    id="newPassword"
                    type="password"
                    placeholder="Nhập mật khẩu mới"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={isSubmitting}
                  />
                  <ul className="mt-2 space-y-1 rounded-md border border-border bg-secondary p-2.5 text-caption">
                    {checks.map((item) => (
                      <li
                        key={item.label}
                        className={item.ok ? "text-success font-medium" : "text-muted-foreground"}
                      >
                        {item.ok ? "✓" : "•"} {item.label}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmNewPassword" required>
                    Xác nhận mật khẩu mới
                  </Label>
                  <Input
                    id="confirmNewPassword"
                    type="password"
                    placeholder="Nhập lại mật khẩu mới"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    className="sm:w-1/3"
                    onClick={() => setStep(1)}
                    disabled={isSubmitting}
                  >
                    Quay lại
                  </Button>
                  <Button type="submit" className="sm:w-2/3" disabled={isSubmitting}>
                    {isSubmitting ? "Đang xử lý..." : "Đặt lại mật khẩu"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        <div className="text-center text-caption text-muted-foreground">
          <Link href="/login" className="font-semibold text-primary hover:underline">
            ← Quay lại Đăng nhập
          </Link>
        </div>
      </div>
    </main>
  )
}
