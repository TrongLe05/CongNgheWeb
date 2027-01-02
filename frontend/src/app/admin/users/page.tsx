"use client"

import * as React from "react"
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Unlock,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import {
  userService,
  type ImportStudentsResult,
  type LookupClass,
  type LookupCohort,
  type LookupFaculty,
  type LookupRole,
  type PasswordMode,
  type RoleAssignmentPayload,
  type UserListItem,
} from "@/services/user-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { ConfirmDialog } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PageHead } from "@/components/ui/page-chrome"
import { Pagination } from "@/components/ui/pagination"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export default function AdminUsersPage() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission("users.manage")
  const canImport = hasPermission("users.import")
  const canManageRoles = hasPermission("roles.manage")

  const [users, setUsers] = React.useState<UserListItem[]>([])
  const [totalCount, setTotalCount] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(true)
  const [refreshTick, setRefreshTick] = React.useState(0)

  // Filters
  const [search, setSearch] = React.useState("")
  const [filterFacultyId, setFilterFacultyId] = React.useState("")
  const [filterClassId, setFilterClassId] = React.useState("")
  const [filterRoleId, setFilterRoleId] = React.useState("")
  const [filterLocked, setFilterLocked] = React.useState<"" | "true" | "false">("")

  // Lookups
  const [faculties, setFaculties] = React.useState<LookupFaculty[]>([])
  const [cohorts, setCohorts] = React.useState<LookupCohort[]>([])
  const [classes, setClasses] = React.useState<LookupClass[]>([])
  const [roles, setRoles] = React.useState<LookupRole[]>([])

  // Create / Edit User Sheet
  const [userSheetOpen, setUserSheetOpen] = React.useState(false)
  const [editingUserId, setEditingUserId] = React.useState<string | null>(null)
  const [studentCode, setStudentCode] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [fullName, setFullName] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [address, setAddress] = React.useState("")
  const [facultyId, setFacultyId] = React.useState("")
  const [classId, setClassId] = React.useState("")
  const [cohortId, setCohortId] = React.useState("")
  const [passwordMode, setPasswordMode] = React.useState<PasswordMode>("MSSV_AT_FACULTY")
  const [roleAssignments, setRoleAssignments] = React.useState<RoleAssignmentPayload[]>([])
  const [submittingUser, setSubmittingUser] = React.useState(false)

  // Import Sheet
  const [importSheetOpen, setImportSheetOpen] = React.useState(false)
  const [importClassId, setImportClassId] = React.useState("")
  const [importPasswordMode, setImportPasswordMode] = React.useState<PasswordMode>("MSSV_AT_FACULTY")
  const [importFile, setImportFile] = React.useState<File | null>(null)
  const [importing, setImporting] = React.useState(false)
  const [importResult, setImportResult] = React.useState<ImportStudentsResult | null>(null)

  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [userFormError, setUserFormError] = React.useState<string | null>(null)
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null)
  const [generatedPasswordBanner, setGeneratedPasswordBanner] = React.useState<string | null>(null)
  const [confirmAction, setConfirmAction] = React.useState<
    | { type: "lock"; user: UserListItem }
    | { type: "delete"; user: UserListItem }
    | { type: "reset-password"; user: UserListItem }
    | null
  >(null)

  React.useEffect(() => {
    if (!canManage && !canImport) return
    let cancelled = false
    const run = async () => {
      try {
        const [fRes, coRes, clRes] = await Promise.all([
          userService.getLookupFaculties(),
          userService.getLookupCohorts(),
          userService.getLookupClasses(),
        ])
        if (!cancelled) {
          setFaculties(fRes.items)
          setCohorts(coRes.items)
          setClasses(clRes.items)
        }
        if (canManageRoles) {
          const rRes = await userService.getLookupRoles()
          if (!cancelled) setRoles(rRes.items)
        }
      } catch {
        // Ignore lookup error
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [canManage, canImport, canManageRoles])

  React.useEffect(() => {
    if (!canManage) return
    let cancelled = false
    const run = async () => {
      try {
        const res = await userService.getUsers({
          search: search.trim() || undefined,
          facultyId: filterFacultyId || undefined,
          classId: filterClassId || undefined,
          roleId: filterRoleId || undefined,
          isLocked: filterLocked === "" ? undefined : filterLocked === "true",
          page,
          pageSize: 20,
        })
        if (!cancelled) {
          setUsers(res.items)
          setTotalCount(res.totalCount)
          setErrorMsg(null)
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof ApiError ? err.message : "Không thể tải danh sách tài khoản.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [canManage, search, filterFacultyId, filterClassId, filterRoleId, filterLocked, page, refreshTick])

  const triggerReload = () => {
    setLoading(true)
    setRefreshTick((t) => t + 1)
  }

  const openCreateUser = () => {
    setEditingUserId(null)
    setStudentCode("")
    setEmail("")
    setFullName("")
    setPhone("")
    setAddress("")
    setFacultyId("")
    setClassId("")
    setCohortId("")
    setPasswordMode("MSSV_AT_FACULTY")
    const studentRole = roles.find((r) => r.code === "STUDENT")
    setRoleAssignments(studentRole ? [{ roleId: studentRole.id, facultyId: null }] : [])
    setErrorMsg(null)
    setUserSheetOpen(true)
  }

  const openEditUser = async (userId: string) => {
    setErrorMsg(null)
    try {
      const detail = await userService.getUserById(userId)
      setEditingUserId(detail.id)
      setStudentCode(detail.studentCode ?? "")
      setEmail(detail.email)
      setFullName(detail.fullName)
      setPhone(detail.phone ?? "")
      setAddress(detail.address ?? "")
      setFacultyId(detail.facultyId ?? "")
      setClassId(detail.classId ?? "")
      setCohortId(detail.cohortId ?? "")
      setRoleAssignments(
        detail.roles.map((r) => ({ roleId: r.roleId, facultyId: r.facultyId })),
      )
      setUserSheetOpen(true)
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Không thể tải chi tiết tài khoản.")
    }
  }

  const addRoleAssignmentRow = () => {
    const fallbackRole = roles[0]
    if (!fallbackRole) return
    setRoleAssignments((prev) => [
      ...prev,
      { roleId: fallbackRole.id, facultyId: fallbackRole.scopeType === "FACULTY" ? faculties[0]?.id ?? null : null },
    ])
  }

  const updateRoleAssignmentRow = (index: number, patch: Partial<RoleAssignmentPayload>) => {
    setRoleAssignments((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    )
  }

  const removeRoleAssignmentRow = (index: number) => {
    setRoleAssignments((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmitUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmittingUser(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    setGeneratedPasswordBanner(null)
    try {
      if (editingUserId) {
        await userService.updateUser(editingUserId, {
          studentCode: studentCode.trim() || null,
          email: email.trim(),
          fullName: fullName.trim(),
          phone: phone.trim() || null,
          address: address.trim() || null,
          facultyId: facultyId || null,
          classId: classId || null,
          cohortId: cohortId || null,
        })
        if (canManageRoles) {
          await userService.updateUserRoles(editingUserId, roleAssignments)
        }
        setSuccessMsg("Đã cập nhật tài khoản thành công.")
      } else {
        const created = await userService.createUser({
          studentCode: studentCode.trim() || null,
          email: email.trim(),
          fullName: fullName.trim(),
          phone: phone.trim() || null,
          address: address.trim() || null,
          facultyId: facultyId || null,
          classId: classId || null,
          cohortId: cohortId || null,
          passwordMode,
          roleAssignments,
        })
        setSuccessMsg(`Đã tạo tài khoản ${created.user.fullName}.`)
        setGeneratedPasswordBanner(
          `Mật khẩu tạm (chỉ hiển thị 1 lần) cho ${created.user.email}: ${created.generatedPassword}`,
        )
      }
      setUserSheetOpen(false)
      triggerReload()
    } catch (err) {
      setUserFormError(err instanceof ApiError ? err.message : "Không thể lưu tài khoản.")
    } finally {
      setSubmittingUser(false)
    }
  }

  const executeConfirmedAction = async () => {
    if (!confirmAction) return
    const { type, user } = confirmAction
    setErrorMsg(null)
    setSuccessMsg(null)
    if (type === "lock") {
      const action = user.isLocked ? "mở khóa" : "khóa"
      try {
        await userService.setLockStatus(user.id, !user.isLocked)
        setSuccessMsg(`Đã ${action} tài khoản ${user.fullName}.`)
        triggerReload()
      } catch (err) {
        setErrorMsg(err instanceof ApiError ? err.message : `Không thể ${action} tài khoản.`)
      }
      return
    }
    if (type === "reset-password") {
      try {
        const res = await userService.resetPassword(user.id, "RANDOM_STRONG")
        setSuccessMsg(`Đã đặt lại mật khẩu cho ${user.fullName}.`)
        setGeneratedPasswordBanner(
          `Mật khẩu mới (chỉ hiển thị 1 lần) cho ${user.email}: ${res.generatedPassword}`,
        )
      } catch (err) {
        setErrorMsg(err instanceof ApiError ? err.message : "Không thể đặt lại mật khẩu.")
      }
      return
    }
    try {
      await userService.deleteUser(user.id)
      setSuccessMsg(`Đã xóa mềm tài khoản ${user.fullName}.`)
      triggerReload()
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Không thể xóa tài khoản.")
    }
  }

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!importFile || !importClassId) return
    setImporting(true)
    setErrorMsg(null)
    setImportResult(null)
    try {
      const res = await userService.importStudents(importFile, importClassId, importPasswordMode)
      setImportResult(res)
      if (res.importedCount > 0) {
        triggerReload()
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Import file thất bại.")
    } finally {
      setImporting(false)
    }
  }

  const downloadCredentialsCsv = () => {
    if (!importResult || importResult.generatedCredentials.length === 0) return
    const header = "RowNumber,StudentCode,FullName,Email,TemporaryPassword\n"
    const body = importResult.generatedCredentials
      .map(
        (c) =>
          `${c.rowNumber},"${c.studentCode}","${c.fullName.replace(/"/g, '""')}","${c.email}","${c.temporaryPassword.replace(/"/g, '""')}"`,
      )
      .join("\n")
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "imported-student-credentials.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  if (!canManage && !canImport) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>Không đủ quyền truy cập</AlertTitle>
        <AlertDescription>Bạn cần quyền users.manage hoặc users.import để truy cập trang này.</AlertDescription>
      </Alert>
    )
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / 20))

  return (
    <div className="space-y-4">
      <PageHead
        title="Quản lý Tài khoản Người dùng"
        description="Cấp tài khoản lẻ, Import Excel/CSV theo lớp, phân vai trò & phạm vi Khoa, khóa/mở khóa và xóa mềm."
        actions={
          <>
            {canImport && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setImportResult(null)
                  setImportFile(null)
                  setImportClassId(classes[0]?.id ?? "")
                  setImportSheetOpen(true)
                }}
              >
                <FileSpreadsheet />
                Import Excel / CSV
              </Button>
            )}
            {canManage && (
              <Button size="sm" onClick={openCreateUser}>
                <Plus />
                Thêm tài khoản
              </Button>
            )}
          </>
        }
      />

      {errorMsg && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Lỗi thao tác</AlertTitle>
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

      {generatedPasswordBanner && (
        <Alert variant="warning">
          <KeyRound />
          <AlertTitle>Thông tin mật khẩu tạm thời</AlertTitle>
          <AlertDescription className="font-mono">{generatedPasswordBanner}</AlertDescription>
        </Alert>
      )}

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Danh sách Tài khoản ({totalCount})</CardTitle>
            <CardDescription>Lọc nhanh theo MSSV, Họ tên, Email, Khoa, Lớp, Vai trò hoặc trạng thái khóa.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  id="users-search"
                  type="search"
                  aria-label="Tìm kiếm tài khoản theo MSSV, Họ tên hoặc Email"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setPage(1)
                  }}
                  placeholder="Tìm MSSV, Họ tên, Email..."
                  className="pl-9"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <Select
                  value={filterFacultyId || "__all__"}
                  onValueChange={(v) => {
                    setFilterFacultyId(v === "__all__" ? "" : v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger aria-label="Lọc theo Khoa" label="Khoa" active={Boolean(filterFacultyId)}>
                    <SelectValue placeholder="Tất cả" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Tất cả Khoa</SelectItem>
                    {faculties.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={filterClassId || "__all__"}
                  onValueChange={(v) => {
                    setFilterClassId(v === "__all__" ? "" : v)
                    setPage(1)
                  }}
                >
                  <SelectTrigger aria-label="Lọc theo Lớp" label="Lớp" active={Boolean(filterClassId)}>
                    <SelectValue placeholder="Tất cả" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Tất cả Lớp</SelectItem>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {roles.length > 0 && (
                  <Select
                    value={filterRoleId || "__all__"}
                    onValueChange={(v) => {
                      setFilterRoleId(v === "__all__" ? "" : v)
                      setPage(1)
                    }}
                  >
                    <SelectTrigger aria-label="Lọc theo Vai trò" label="Vai trò" active={Boolean(filterRoleId)}>
                      <SelectValue placeholder="Tất cả" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">Tất cả Vai trò</SelectItem>
                      {roles.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                <Select
                  value={filterLocked || "__all__"}
                  onValueChange={(v) => {
                    setFilterLocked((v === "__all__" ? "" : v) as "" | "true" | "false")
                    setPage(1)
                  }}
                >
                  <SelectTrigger aria-label="Lọc theo Trạng thái" label="Trạng thái" active={Boolean(filterLocked)}>
                    <SelectValue placeholder="Tất cả" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Tất cả Trạng thái</SelectItem>
                    <SelectItem value="false">Đang hoạt động</SelectItem>
                    <SelectItem value="true">Đã khóa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-border">
              {loading ? (
                <div className="space-y-2.5 p-4">
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tài khoản</TableHead>
                      <TableHead>Khoa / Lớp</TableHead>
                      <TableHead>Vai trò</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="font-semibold text-foreground">{u.fullName}</div>
                          <div className="text-caption text-muted-foreground">
                            {u.studentCode ? `${u.studentCode} • ` : ""}
                            {u.email}
                          </div>
                        </TableCell>
                        <TableCell className="text-caption">
                          <div>{u.facultyName || "—"}</div>
                          <div className="text-muted-foreground">{u.classCode || "—"}</div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {u.roles.map((r) => (
                              <Badge key={`${r.roleId}-${r.facultyId ?? "g"}`} variant="info">
                                {r.roleCode}
                                {r.facultyCode ? `:${r.facultyCode}` : ""}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={u.isLocked ? "destructive" : "success"}>
                            {u.isLocked ? "Đã khóa" : "Hoạt động"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title="Sửa thông tin & Vai trò"
                              onClick={() => void openEditUser(u.id)}
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title={u.isLocked ? "Mở khóa" : "Khóa tài khoản"}
                              onClick={() => setConfirmAction({ type: "lock", user: u })}
                            >
                              {u.isLocked ? <Unlock className="size-4 text-success" /> : <Lock className="size-4 text-warning" />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title="Reset mật khẩu"
                              onClick={() => setConfirmAction({ type: "reset-password", user: u })}
                            >
                              <KeyRound className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              title="Xóa mềm tài khoản"
                              onClick={() => setConfirmAction({ type: "delete", user: u })}
                            >
                              <Trash2 className="size-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {users.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="p-6 text-center text-muted-foreground">
                          Không tìm thấy tài khoản nào phù hợp.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between text-caption text-muted-foreground">
                <span>
                  Trang {page} / {totalPages}
                </span>
                <Pagination page={page} pageCount={totalPages} onPageChange={setPage} />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create / Edit User Sheet */}
      <Sheet
        open={userSheetOpen}
        onOpenChange={(open) => {
          setUserSheetOpen(open)
          if (!open) setUserFormError(null)
        }}
      >
        <SheetContent side="right" className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingUserId ? "Cập nhật tài khoản" : "Thêm tài khoản lẻ"}</SheetTitle>
            <SheetDescription>
              {editingUserId
                ? "Chỉnh sửa thông tin cá nhân, đơn vị và phân quyền của tài khoản."
                : "Tài khoản mới luôn đặt cờ bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên."}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmitUser} className="mt-4 space-y-3.5 px-4 pb-2">
            {userFormError && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Không thể lưu tài khoản</AlertTitle>
                <AlertDescription>{userFormError}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="u-code">MSSV (để trống nếu là Cán bộ/Admin)</Label>
              <Input
                id="u-code"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                placeholder="VD: 0023412345"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="u-name">Họ và tên</Label>
              <Input
                id="u-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="u-email">Email</Label>
              <Input
                id="u-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="u-phone">SĐT</Label>
                <Input id="u-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="u-address">Địa chỉ</Label>
                <Input id="u-address" value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="u-faculty">Khoa</Label>
              <Select
                value={facultyId || "__none__"}
                onValueChange={(v) => setFacultyId(v === "__none__" ? "" : v)}
              >
                <SelectTrigger id="u-faculty" aria-label="Khoa">
                  <SelectValue placeholder="-- Không chọn --" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">-- Không chọn --</SelectItem>
                  {faculties.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.code} — {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="u-class">Lớp</Label>
                <Select
                  value={classId || "__none__"}
                  onValueChange={(v) => setClassId(v === "__none__" ? "" : v)}
                >
                  <SelectTrigger id="u-class" aria-label="Lớp">
                    <SelectValue placeholder="-- Không chọn --" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">-- Không chọn --</SelectItem>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="u-cohort">Khóa học</Label>
                <Select
                  value={cohortId || "__none__"}
                  onValueChange={(v) => setCohortId(v === "__none__" ? "" : v)}
                >
                  <SelectTrigger id="u-cohort" aria-label="Khóa học">
                    <SelectValue placeholder="-- Không chọn --" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">-- Không chọn --</SelectItem>
                    {cohorts.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {!editingUserId && (
              <div className="space-y-1.5">
                <Label htmlFor="u-pwd-mode">Chế độ mật khẩu mặc định</Label>
                <Select
                  value={passwordMode}
                  onValueChange={(v) => setPasswordMode(v as PasswordMode)}
                >
                  <SelectTrigger id="u-pwd-mode" aria-label="Chế độ mật khẩu mặc định">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MSSV_AT_FACULTY">&lt;MSSV&gt;@&lt;MãKhoa&gt;</SelectItem>
                    <SelectItem value="RANDOM_STRONG">Ngẫu nhiên mạnh (12 ký tự)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {roles.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-1.5">
                    <Shield className="size-3.5 text-primary" />
                    Vai trò & Phạm vi Khoa
                  </Label>
                  <Button type="button" size="sm" variant="outline" onClick={addRoleAssignmentRow}>
                    + Thêm vai trò
                  </Button>
                </div>
                <div className="space-y-2">
                  {roleAssignments.map((row, idx) => {
                    const roleObj = roles.find((r) => r.id === row.roleId)
                    const needsFaculty = roleObj?.scopeType === "FACULTY"
                    return (
                      <div key={idx} className="flex flex-col gap-1.5 rounded-md border border-border p-2">
                        <div className="flex items-center gap-2">
                          <div className="min-w-0 flex-1">
                            <Select
                              value={row.roleId}
                              onValueChange={(nextRoleId) => {
                                const nextRole = roles.find((r) => r.id === nextRoleId)
                                updateRoleAssignmentRow(idx, {
                                  roleId: nextRoleId,
                                  facultyId:
                                    nextRole?.scopeType === "FACULTY"
                                      ? row.facultyId || faculties[0]?.id || null
                                      : null,
                                })
                              }}
                            >
                              <SelectTrigger aria-label="Chọn vai trò" className="h-8 text-caption">
                                <SelectValue placeholder="Chọn vai trò" />
                              </SelectTrigger>
                              <SelectContent>
                                {roles.map((r) => (
                                  <SelectItem key={r.id} value={r.id}>
                                    {r.name} ({r.scopeType})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Xóa vai trò"
                            onClick={() => removeRoleAssignmentRow(idx)}
                          >
                            <Trash2 className="size-3.5 text-destructive" />
                          </Button>
                        </div>
                        {needsFaculty && (
                          <Select
                            value={row.facultyId ?? "__none__"}
                            onValueChange={(v) =>
                              updateRoleAssignmentRow(idx, { facultyId: v === "__none__" ? null : v })
                            }
                          >
                            <SelectTrigger aria-label="Chọn Khoa áp dụng" className="h-8 text-caption">
                              <SelectValue placeholder="-- Chọn Khoa áp dụng --" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none__">-- Chọn Khoa áp dụng --</SelectItem>
                              {faculties.map((f) => (
                                <SelectItem key={f.id} value={f.id}>
                                  {f.code} — {f.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-card py-3">
              <Button type="button" variant="outline" onClick={() => setUserSheetOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={submittingUser}>
                {submittingUser ? "Đang lưu..." : "Lưu tài khoản"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Bulk Import Sheet */}
      <Sheet open={importSheetOpen} onOpenChange={setImportSheetOpen}>
        <SheetContent side="right" className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Import Sinh viên Excel / CSV theo Lớp</SheetTitle>
            <SheetDescription>
              Cột bắt buộc: StudentCode, FullName, Email (tùy chọn: Phone, Address).
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleImportSubmit} className="mt-4 space-y-4 px-4 pb-6">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => void userService.downloadImportTemplate()}
            >
              <Download />
              Tải file mẫu (.xlsx)
            </Button>

            <div className="space-y-1.5">
              <Label htmlFor="imp-class" required>Chọn Lớp</Label>
              <Select
                value={importClassId || "__none__"}
                onValueChange={(v) => setImportClassId(v === "__none__" ? "" : v)}
              >
                <SelectTrigger id="imp-class" aria-label="Chọn Lớp">
                  <SelectValue placeholder="-- Chọn Lớp --" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">-- Chọn Lớp --</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="imp-mode">Chế độ mật khẩu mặc định</Label>
              <Select
                value={importPasswordMode}
                onValueChange={(v) => setImportPasswordMode(v as PasswordMode)}
              >
                <SelectTrigger id="imp-mode" aria-label="Chế độ mật khẩu mặc định">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MSSV_AT_FACULTY">&lt;MSSV&gt;@&lt;MãKhoa&gt;</SelectItem>
                  <SelectItem value="RANDOM_STRONG">Ngẫu nhiên mạnh (12 ký tự)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="imp-file">Chọn file .xlsx hoặc .csv</Label>
              <Input
                id="imp-file"
                type="file"
                required
                accept=".xlsx,.csv"
                onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
              />
            </div>

            <Button type="submit" disabled={importing || !importFile || !importClassId} className="w-full">
              <FileSpreadsheet />
              {importing ? "Đang import..." : "Thực hiện Import"}
            </Button>

            {importResult && (
              <div className="space-y-3 border-t border-border pt-3">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="success">Thành công: {importResult.importedCount}</Badge>
                  <Badge variant={importResult.failedCount > 0 ? "destructive" : "secondary"}>
                    Lỗi: {importResult.failedCount}
                  </Badge>
                </div>

                {importResult.generatedCredentials.length > 0 && (
                  <Button type="button" size="sm" variant="outline" onClick={downloadCredentialsCsv}>
                    <Download />
                    Tải danh sách mật khẩu tạm (.csv)
                  </Button>
                )}

                {importResult.errors.length > 0 && (
                  <div className="max-h-48 overflow-y-auto rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-caption">
                    <p className="mb-1 font-semibold text-destructive">Chi tiết dòng lỗi:</p>
                    <ul className="space-y-1">
                      {importResult.errors.map((err, i) => (
                        <li key={i}>
                          Dòng {err.rowNumber}: {err.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </form>
        </SheetContent>
      </Sheet>

      {/* DTHU Kit AlertDialog Confirmation for Lock / Delete / Reset Password */}
      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null)
        }}
        title={
          confirmAction?.type === "delete"
            ? "Xác nhận xóa mềm tài khoản?"
            : confirmAction?.type === "lock"
              ? confirmAction.user.isLocked
                ? "Xác nhận mở khóa tài khoản?"
                : "Xác nhận khóa tài khoản?"
              : "Đặt lại mật khẩu tài khoản?"
        }
        description={
          confirmAction?.type === "delete"
            ? `Bạn có chắc chắn muốn xóa mềm tài khoản "${confirmAction.user.fullName}" (${confirmAction.user.email})? Tài khoản sẽ không thể đăng nhập hệ thống nữa.`
            : confirmAction?.type === "lock"
              ? confirmAction.user.isLocked
                ? `Mở khóa cho tài khoản "${confirmAction.user.fullName}" để người dùng có thể đăng nhập trở lại.`
                : `Khóa tài khoản "${confirmAction.user.fullName}" (${confirmAction.user.email}) sẽ ngăn người dùng truy cập hệ thống ngay lập tức.`
              : confirmAction
                ? `Hệ thống sẽ sinh mật khẩu tạm ngẫu nhiên mạnh mới cho "${confirmAction.user.fullName}" và yêu cầu đổi ở lần đăng nhập kế tiếp.`
                : undefined
        }
        confirmLabel={
          confirmAction?.type === "delete"
            ? "Xóa tài khoản"
            : confirmAction?.type === "lock"
              ? confirmAction.user.isLocked
                ? "Mở khóa"
                : "Khóa tài khoản"
              : "Đặt lại mật khẩu"
        }
        variant={
          confirmAction?.type === "delete" ||
          (confirmAction?.type === "lock" && !confirmAction.user.isLocked)
            ? "destructive"
            : "default"
        }
        onConfirm={executeConfirmedAction}
      />
    </div>
  )
}
