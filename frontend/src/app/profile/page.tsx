"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Save,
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
import { PortalFooter } from "@/components/layout/portal-footer"
import { PortalHeader } from "@/components/layout/portal-header"
import { SocialWorkHistoryList } from "@/components/profile/social-work-history-list"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { PageBreadcrumb } from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PageHead } from "@/components/ui/page-chrome"

export default function ProfilePage() {
  const { isAuthenticated, isLoading, changePassword } = useAuth()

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
  const [summaryError, setSummaryError] = React.useState<string | null>(null)
  const [passwordError, setPasswordError] = React.useState<string | null>(null)
  const [passwordSuccess, setPasswordSuccess] = React.useState<string | null>(null)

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
        if (!cancelled) {
          setSummary(data)
          setSummaryError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setSummaryError(
            err instanceof ApiError ? err.message : "Không thể tải tiến độ và lịch sử Công tác Xã hội.",
          )
        }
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
    setPasswordError(null)
    setPasswordSuccess(null)
    if (newPassword.length < 8) {
      setPasswordError("Mật khẩu mới cần tối thiểu 8 ký tự.")
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Mật khẩu xác nhận không khớp.")
      return
    }
    setChangingPassword(true)
    try {
      await changePassword(currentPassword, newPassword, confirmPassword)
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setPasswordSuccess("Đã đổi mật khẩu thành công.")
    } catch (err) {
      setPasswordError(err instanceof ApiError ? err.message : "Đổi mật khẩu thất bại.")
    } finally {
      setChangingPassword(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-frame text-foreground">
        <PortalHeader />
        <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-muted-foreground outline-none">
          <h1 className="sr-only">Hồ sơ cá nhân &amp; Sổ cái CTXH</h1>
          <p className="text-body">Đang tải hồ sơ cá nhân...</p>
        </main>
        <PortalFooter />
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col bg-frame text-foreground">
        <PortalHeader />
        <main id="main-content" tabIndex={-1} className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-5 px-4 py-6 outline-none sm:px-6">
          <PageBreadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Hồ sơ cá nhân & Sổ cái CTXH" }]} />
          <Card>
            <EmptyState
              icon={<UserIcon />}
              title="Đăng nhập để xem hồ sơ & Sổ cái CTXH"
              titleAs="h1"
              description="Vui lòng đăng nhập bằng tài khoản sinh viên hoặc cán bộ DTHU để xem tiến độ tích lũy 8.0 ngày Công tác xã hội."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button asChild>
                    <Link href="/login">Đăng nhập ngay</Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/">Về Trang chủ</Link>
                  </Button>
                </div>
              }
            />
          </Card>
        </main>
        <PortalFooter />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-frame text-foreground">
      <PortalHeader />

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-6 outline-none">
        <PageBreadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Hồ sơ cá nhân & Sổ cái CTXH" }]} />
        <PageHead
          title="Hồ sơ cá nhân & Sổ cái CTXH"
          description="Cập nhật thông tin liên hệ, đổi mật khẩu và theo dõi tiến độ tích lũy 8.0 ngày Công tác xã hội."
        />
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
                        <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-small font-medium text-foreground transition-colors focus-within:ring-2 focus-within:ring-ring hover:bg-secondary">
                          <Upload className="size-4" aria-hidden />
                          <span>{uploadingAvatar ? "Đang tải lên..." : "Đổi ảnh đại diện"}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="sr-only"
                            aria-label="Chọn ảnh đại diện mới"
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

            <Card id="bao-mat">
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
                  {passwordError && (
                    <Alert variant="destructive">
                      <AlertCircle />
                      <AlertTitle>Đổi mật khẩu thất bại</AlertTitle>
                      <AlertDescription>{passwordError}</AlertDescription>
                    </Alert>
                  )}
                  {passwordSuccess && (
                    <Alert variant="success">
                      <CheckCircle2 />
                      <AlertTitle>Thành công</AlertTitle>
                      <AlertDescription>{passwordSuccess}</AlertDescription>
                    </Alert>
                  )}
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
          <div className="lg:col-span-7 space-y-4">
            {summaryError && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Không thể tải lịch sử CTXH</AlertTitle>
                <AlertDescription>{summaryError}</AlertDescription>
              </Alert>
            )}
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

      <PortalFooter />
    </div>
  )
}
