"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  CheckCircle2,
  Home,
  KeyRound,
  Save,
  ShieldCheck,
  Upload,
  User as UserIcon,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import {
  userService,
  type SocialWorkSummary,
  type UserDetail,
} from "@/services/user-service"
import { SocialWorkHistoryList } from "@/components/profile/social-work-history-list"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function ProfilePage() {
  const { isAuthenticated, isLoading, canAccessAdmin, changePassword } = useAuth()

  const [profile, setProfile] = React.useState<UserDetail | null>(null)
  const [avatarSignedUrl, setAvatarSignedUrl] = React.useState<string | null>(null)
  const [summary, setSummary] = React.useState<SocialWorkSummary | null>(null)
  const [historyPage, setHistoryPage] = React.useState(1)
  const [loadingProfile, setLoadingProfile] = React.useState(true)
  const [loadingSummary, setLoadingSummary] = React.useState(true)

  const [phone, setPhone] = React.useState("")
  const [address, setAddress] = React.useState("")
  const [savingProfile, setSavingProfile] = React.useState(false)
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false)

  const [currentPassword, setCurrentPassword] = React.useState("")
  const [newPassword, setNewPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [changingPassword, setChangingPassword] = React.useState(false)

  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false
    const run = async () => {
      try {
        const data = await userService.getMyProfile()
        if (cancelled) return
        setProfile(data)
        setPhone(data.phone ?? "")
        setAddress(data.address ?? "")
        if (data.avatarUrl) {
          try {
            const signed = await userService.getSignedFileUrl(data.avatarUrl)
            if (!cancelled) setAvatarSignedUrl(signed.signedUrl)
          } catch {
            // Keep placeholder if signed URL fails
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof ApiError ? err.message : "Không thể tải thông tin hồ sơ.")
        }
      } finally {
        if (!cancelled) setLoadingProfile(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [isAuthenticated])

  React.useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false
    const run = async () => {
      try {
        const data = await userService.getMySocialWorkSummary(historyPage, 20)
        if (!cancelled) setSummary(data)
      } catch {
        // Non-blocking error for summary
      } finally {
        if (!cancelled) setLoadingSummary(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, historyPage])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const updated = await userService.updateMyProfile({
        phone: phone.trim(),
        address: address.trim(),
      })
      setProfile(updated)
      setSuccessMsg("Đã cập nhật thông tin liên hệ thành công.")
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Cập nhật hồ sơ thất bại.")
    } finally {
      setSavingProfile(false)
    }
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingAvatar(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const uploaded = await userService.uploadAvatar(file)
      const updated = await userService.updateMyProfile({ avatarUrl: uploaded.objectPath })
      setProfile(updated)
      const signed = await userService.getSignedFileUrl(uploaded.objectPath)
      setAvatarSignedUrl(signed.signedUrl)
      setSuccessMsg("Đã cập nhật ảnh đại diện thành công.")
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Tải ảnh đại diện thất bại.")
    } finally {
      setUploadingAvatar(false)
      e.target.value = ""
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      setErrorMsg("Mật khẩu xác nhận không khớp.")
      return
    }
    setChangingPassword(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      await changePassword(currentPassword, newPassword, confirmPassword)
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setSuccessMsg("Đã đổi mật khẩu thành công.")
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Đổi mật khẩu thất bại.")
    } finally {
      setChangingPassword(false)
    }
  }

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-frame text-muted-foreground">
        Đang tải hồ sơ cá nhân...
      </main>
    )
  }

  if (!isAuthenticated) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-frame px-4 py-10">
        <Card className="w-full max-w-[420px]">
          <CardHeader>
            <CardTitle>Yêu cầu đăng nhập</CardTitle>
            <CardDescription>Vui lòng đăng nhập để xem hồ sơ và tiến độ CTXH của bạn.</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button asChild>
              <Link href="/login">Đăng nhập</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Về Trang chủ</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-frame text-foreground">
      <header className="sticky top-0 z-chrome border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground text-caption font-bold">
              CTXH
            </span>
            <h1 className="truncate text-title font-bold">Hồ sơ Cá nhân</h1>
          </div>
          <div className="flex items-center gap-2">
            {canAccessAdmin && (
              <Button asChild size="sm">
                <Link href="/admin">
                  <ShieldCheck />
                  Vào Trang Quản Trị
                </Link>
              </Button>
            )}
            <Button asChild size="sm" variant="outline">
              <Link href="/">
                <Home />
                Trang chủ
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
        {errorMsg && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>Lỗi</AlertTitle>
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        )}

        {successMsg && (
          <Alert variant="success">
            <CheckCircle2 />
            <AlertTitle>Thành công</AlertTitle>
            <AlertDescription>{successMsg}</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Read-only Identity + Avatar + Editable Contact */}
          <div className="space-y-5 lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserIcon className="size-4 text-primary" />
                  Thông tin định danh
                </CardTitle>
                <CardDescription>
                  MSSV, Khoa, Lớp và Khóa học do Nhà trường quản lý (chỉ đọc).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {loadingProfile ? (
                  <p className="text-small text-muted-foreground">Đang tải thông tin...</p>
                ) : (
                  <>
                    <div className="flex items-center gap-4">
                      {avatarSignedUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatarSignedUrl}
                          alt={profile?.fullName ?? "Avatar"}
                          className="size-16 rounded-full border border-border object-cover"
                        />
                      ) : (
                        <div className="flex size-16 items-center justify-center rounded-full border border-border bg-muted text-heading font-bold text-muted-foreground">
                          {profile?.fullName?.charAt(0)?.toUpperCase() ?? "U"}
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <p className="truncate font-semibold text-foreground">{profile?.fullName}</p>
                        <p className="truncate text-caption text-muted-foreground">{profile?.email}</p>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-caption font-medium hover:bg-muted/40">
                          <Upload className="size-3.5" />
                          <span>{uploadingAvatar ? "Đang tải lên..." : "Đổi ảnh đại diện"}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            disabled={uploadingAvatar}
                            onChange={(e) => void handleAvatarUpload(e)}
                          />
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-muted/20 p-3 text-small">
                      <div>
                        <p className="text-caption text-muted-foreground">MSSV</p>
                        <p className="font-medium">{profile?.studentCode || "—"}</p>
                      </div>
                      <div>
                        <p className="text-caption text-muted-foreground">Khóa học</p>
                        <p className="font-medium">{profile?.cohortName || profile?.cohortCode || "—"}</p>
                      </div>
                      <div>
                        <p className="text-caption text-muted-foreground">Khoa</p>
                        <p className="font-medium">{profile?.facultyName || "—"}</p>
                      </div>
                      <div>
                        <p className="text-caption text-muted-foreground">Lớp</p>
                        <p className="font-medium">{profile?.classCode || "—"}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {profile?.roles.map((r) => (
                        <Badge key={`${r.roleId}-${r.facultyId ?? "global"}`} variant="info">
                          {r.roleName}
                          {r.facultyCode ? ` (${r.facultyCode})` : ""}
                        </Badge>
                      ))}
                    </div>

                    <form onSubmit={handleSaveProfile} className="space-y-3 border-t border-border pt-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="profile-phone">Số điện thoại</Label>
                        <Input
                          id="profile-phone"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0912345678"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="profile-address">Địa chỉ liên hệ</Label>
                        <Input
                          id="profile-address"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Cao Lãnh, Đồng Tháp"
                        />
                      </div>
                      <Button type="submit" disabled={savingProfile} className="w-full">
                        <Save />
                        {savingProfile ? "Đang lưu..." : "Lưu thông tin liên hệ"}
                      </Button>
                    </form>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="size-4 text-primary" />
                  Đổi mật khẩu
                </CardTitle>
                <CardDescription>
                  Mật khẩu mới cần tối thiểu 8 ký tự gồm chữ hoa, chữ thường, số và ký tự đặc biệt.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="curr-pwd">Mật khẩu hiện tại</Label>
                    <Input
                      id="curr-pwd"
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-pwd">Mật khẩu mới</Label>
                    <Input
                      id="new-pwd"
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="confirm-pwd">Xác nhận mật khẩu mới</Label>
                    <Input
                      id="confirm-pwd"
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                  <Button type="submit" variant="outline" disabled={changingPassword} className="w-full">
                    {changingPassword ? "Đang đổi mật khẩu..." : "Cập nhật mật khẩu"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Social Work Match History */}
          <div className="lg:col-span-7">
            <SocialWorkHistoryList
              summary={summary}
              loading={loadingSummary}
              page={historyPage}
              onPageChange={(nextPage) => {
                setLoadingSummary(true)
                setHistoryPage(nextPage)
              }}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
