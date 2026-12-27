"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, Eye, EyeOff, LogIn, ShieldCheck } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function LoginPage() {
  const router = useRouter()
  const { login } = useAuth()

  const [identifier, setIdentifier] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [fieldErrors, setFieldErrors] = React.useState<{ identifier?: string; password?: string }>({})
  const [apiError, setApiError] = React.useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setApiError(null)

    const errors: { identifier?: string; password?: string } = {}
    if (!identifier.trim()) {
      errors.identifier = "Vui lòng nhập Email hoặc Mã số sinh viên."
    }
    if (!password) {
      errors.password = "Vui lòng nhập mật khẩu."
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)

    try {
      const result = await login(identifier.trim(), password)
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
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-frame px-4 py-10">
      <div className="w-full max-w-[420px] space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex size-12 items-center justify-center rounded-lg bg-dthu-navy text-white">
            <ShieldCheck className="size-6" />
          </div>
          <h1 className="text-heading font-bold text-foreground">
            Quản lý hoạt động công tác xã hội
          </h1>
          <p className="text-body text-muted-foreground">
            Đăng nhập bằng tài khoản do Nhà trường cấp (Email hoặc MSSV)
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Đăng nhập hệ thống</CardTitle>
            <CardDescription>Nhập thông tin tài khoản để tiếp tục</CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {apiError && (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertDescription>{apiError}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="identifier" required>
                  Email hoặc MSSV
                </Label>
                <Input
                  id="identifier"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  placeholder="Ví dụ: 0023412345 hoặc sv@dthu.edu.vn"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.identifier)}
                  disabled={isSubmitting}
                />
                {fieldErrors.identifier && (
                  <p className="text-caption text-destructive">{fieldErrors.identifier}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="password" required>
                    Mật khẩu
                  </Label>
                  <Link
                    href="/forgot-password"
                    className="text-caption font-semibold text-primary hover:underline"
                  >
                    Quên mật khẩu?
                  </Link>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Nhập mật khẩu"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.password)}
                    disabled={isSubmitting}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="text-caption text-destructive">{fieldErrors.password}</p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                <LogIn />
                {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="text-center text-caption text-muted-foreground">
          <Link href="/" className="font-semibold text-primary hover:underline">
            ← Quay lại Trang chủ
          </Link>
        </div>
      </div>
    </main>
  )
}
