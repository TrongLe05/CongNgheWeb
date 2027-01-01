"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AlertCircle, CheckCircle2, LockKeyhole, LogOut } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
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

export default function ForceChangePasswordPage() {
  const router = useRouter()
  const { user, isLoading, changePassword, logout } = useAuth()

  const [currentPassword, setCurrentPassword] = React.useState("")
  const [newPassword, setNewPassword] = React.useState("")
  const [confirmNewPassword, setConfirmNewPassword] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [success, setSuccess] = React.useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const checks = getPasswordChecks(newPassword)

  React.useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login")
    }
  }, [isLoading, user, router])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setError("Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.")
      return
    }
    if (newPassword !== confirmNewPassword) {
      setError("Mật khẩu mới và xác nhận mật khẩu không khớp.")
      return
    }

    setIsSubmitting(true)
    try {
      const res = await changePassword(currentPassword, newPassword, confirmNewPassword)
      setSuccess(res.message)
      router.replace("/")
    } catch (err) {
      setError(err instanceof ApiError ? err.problem.detail || err.message : "Không thể đổi mật khẩu.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-frame px-4 py-10">
      <div className="w-full max-w-[460px] space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex size-12 items-center justify-center rounded-lg bg-dthu-navy text-white">
            <LockKeyhole className="size-6" />
          </div>
          <h1 className="text-heading font-bold text-foreground">Đổi mật khẩu lần đầu</h1>
          <p className="text-body text-muted-foreground">
            Tài khoản của bạn cần thay đổi mật khẩu mặc định trước khi truy cập hệ thống.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Thiết lập mật khẩu bảo mật</CardTitle>
            <CardDescription>
              {user ? `Đang đăng nhập: ${user.fullName} (${user.email})` : "Đang tải thông tin tài khoản..."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              {success && (
                <Alert variant="success">
                  <CheckCircle2 />
                  <AlertDescription>{success}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="currentPassword" required>
                  Mật khẩu hiện tại
                </Label>
                <Input
                  id="currentPassword"
                  type="password"
                  placeholder="Nhập mật khẩu mặc định hiện tại"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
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
                  onClick={() => void logout()}
                  disabled={isSubmitting}
                  className="sm:w-1/3"
                >
                  <LogOut />
                  Đăng xuất
                </Button>
                <Button type="submit" className="sm:w-2/3" disabled={isSubmitting}>
                  {isSubmitting ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
