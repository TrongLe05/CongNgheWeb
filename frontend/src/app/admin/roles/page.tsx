"use client"

import * as React from "react"
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Pencil,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import {
  rbacService,
  type PermissionGroup,
  type RoleDetail,
  type RoleListItem,
  type RoleScopeType,
} from "@/services/rbac-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

const SCOPE_OPTIONS: { value: RoleScopeType; label: string }[] = [
  { value: "SCHOOL", label: "SCHOOL — Toàn trường" },
  { value: "FACULTY", label: "FACULTY — Phạm vi Khoa" },
  { value: "EXTERNAL", label: "EXTERNAL — Đơn vị ngoài" },
  { value: "SELF", label: "SELF — Cá nhân" },
]

export default function AdminRolesPage() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission("roles.manage")

  const [roles, setRoles] = React.useState<RoleListItem[]>([])
  const [totalCount, setTotalCount] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState("")
  const [loadingRoles, setLoadingRoles] = React.useState(true)

  const [permissionGroups, setPermissionGroups] = React.useState<PermissionGroup[]>([])
  const [selectedRole, setSelectedRole] = React.useState<RoleDetail | null>(null)
  const [checkedPermissions, setCheckedPermissions] = React.useState<Set<string>>(new Set())
  const [loadingDetail, setLoadingDetail] = React.useState(false)
  const [savingPermissions, setSavingPermissions] = React.useState(false)

  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [editingRole, setEditingRole] = React.useState<RoleListItem | null>(null)
  const [formCode, setFormCode] = React.useState("")
  const [formName, setFormName] = React.useState("")
  const [formScope, setFormScope] = React.useState<RoleScopeType>("FACULTY")
  const [submittingForm, setSubmittingForm] = React.useState(false)

  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null)

  const [refreshTick, setRefreshTick] = React.useState(0)

  React.useEffect(() => {
    if (!canManage) return
    let cancelled = false
    const run = async () => {
      try {
        const res = await rbacService.getRoles({ search: search.trim(), page, pageSize: 20 })
        if (!cancelled) {
          setRoles(res.items)
          setTotalCount(res.totalCount)
          setErrorMsg(null)
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof ApiError ? err.message : "Không thể tải danh sách vai trò.")
        }
      } finally {
        if (!cancelled) {
          setLoadingRoles(false)
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [canManage, search, page, refreshTick])

  React.useEffect(() => {
    if (!canManage) return
    let cancelled = false
    const run = async () => {
      try {
        const groups = await rbacService.getPermissions()
        if (!cancelled) {
          setPermissionGroups(groups)
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof ApiError ? err.message : "Không thể tải danh sách quyền.")
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [canManage])

  const loadRoles = () => {
    setLoadingRoles(true)
    setRefreshTick((t) => t + 1)
  }

  const selectRole = async (roleId: string) => {
    setLoadingDetail(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const detail = await rbacService.getRoleById(roleId)
      setSelectedRole(detail)
      setCheckedPermissions(new Set(detail.permissionIds))
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Không thể tải chi tiết vai trò.")
    } finally {
      setLoadingDetail(false)
    }
  }

  const togglePermission = (permissionId: string) => {
    setCheckedPermissions((prev) => {
      const next = new Set(prev)
      if (next.has(permissionId)) {
        next.delete(permissionId)
      } else {
        next.add(permissionId)
      }
      return next
    })
  }

  const toggleModulePermissions = (group: PermissionGroup) => {
    const allChecked = group.permissions.every((p) => checkedPermissions.has(p.id))
    setCheckedPermissions((prev) => {
      const next = new Set(prev)
      for (const p of group.permissions) {
        if (allChecked) next.delete(p.id)
        else next.add(p.id)
      }
      return next
    })
  }

  const handleSavePermissions = async () => {
    if (!selectedRole) return
    setSavingPermissions(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const updated = await rbacService.updateRolePermissions(
        selectedRole.id,
        Array.from(checkedPermissions),
      )
      setSelectedRole(updated)
      setCheckedPermissions(new Set(updated.permissionIds))
      setSuccessMsg(`Đã cập nhật phân quyền cho vai trò ${updated.name}.`)
      void loadRoles()
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Cập nhật phân quyền thất bại.")
    } finally {
      setSavingPermissions(false)
    }
  }

  const openCreateModal = () => {
    setEditingRole(null)
    setFormCode("")
    setFormName("")
    setFormScope("FACULTY")
    setErrorMsg(null)
    setSheetOpen(true)
  }

  const openEditModal = (role: RoleListItem) => {
    setEditingRole(role)
    setFormCode(role.code)
    setFormName(role.name)
    setFormScope(role.scopeType)
    setErrorMsg(null)
    setSheetOpen(true)
  }

  const handleSubmitRole = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmittingForm(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      if (editingRole) {
        const updated = await rbacService.updateRole(editingRole.id, {
          code: formCode.trim(),
          name: formName.trim(),
          scopeType: formScope,
        })
        setSuccessMsg(`Đã cập nhật vai trò ${updated.name}.`)
        if (selectedRole?.id === updated.id) {
          setSelectedRole(updated)
        }
      } else {
        const created = await rbacService.createRole({
          code: formCode.trim(),
          name: formName.trim(),
          scopeType: formScope,
        })
        setSuccessMsg(`Đã tạo vai trò mới ${created.name}.`)
        setSelectedRole(created)
        setCheckedPermissions(new Set(created.permissionIds))
      }
      setSheetOpen(false)
      void loadRoles()
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Không thể lưu vai trò.")
    } finally {
      setSubmittingForm(false)
    }
  }

  const handleDeleteRole = async (role: RoleListItem) => {
    if (role.isSystem) return
    if (!window.confirm(`Bạn có chắc chắn muốn xóa vai trò "${role.name}" (${role.code})?`)) {
      return
    }
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      await rbacService.deleteRole(role.id)
      setSuccessMsg(`Đã xóa vai trò ${role.name}.`)
      if (selectedRole?.id === role.id) {
        setSelectedRole(null)
        setCheckedPermissions(new Set())
      }
      void loadRoles()
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Không thể xóa vai trò.")
    }
  }

  if (!canManage) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>Không đủ quyền truy cập</AlertTitle>
        <AlertDescription>Bạn cần quyền roles.manage để cấu hình vai trò và phân quyền.</AlertDescription>
      </Alert>
    )
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / 20))

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-heading font-bold text-foreground">Quản lý Vai trò & Phân quyền</h2>
          <p className="text-small text-muted-foreground">
            Cấu hình Dynamic RBAC: quản lý vai trò và ma trận quyền chi tiết theo từng module.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus />
          Tạo vai trò mới
        </Button>
      </div>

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

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Role list */}
        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" />
              Danh sách Vai trò ({totalCount})
            </CardTitle>
            <CardDescription>Bấm chọn một vai trò để cấu hình ma trận quyền bên cạnh.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Tìm mã hoặc tên vai trò..."
                className="pl-9"
              />
            </div>

            {loadingRoles ? (
              <p className="py-6 text-center text-small text-muted-foreground">Đang tải vai trò...</p>
            ) : roles.length === 0 ? (
              <p className="py-6 text-center text-small text-muted-foreground">Chưa có vai trò nào.</p>
            ) : (
              <div className="space-y-2">
                {roles.map((role) => {
                  const isSelected = selectedRole?.id === role.id
                  return (
                    <div
                      key={role.id}
                      onClick={() => void selectRole(role.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          void selectRole(role.id)
                        }
                      }}
                      className={`rounded-md border p-3 transition-colors cursor-pointer ${
                        isSelected
                          ? "border-primary bg-accent"
                          : "border-border bg-card hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-foreground">{role.name}</span>
                            <Badge variant="outline">{role.code}</Badge>
                            {role.isSystem && (
                              <Badge variant="info">
                                <Lock />
                                Hệ thống
                              </Badge>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                            <span>Phạm vi: {role.scopeType}</span>
                            <span>•</span>
                            <span>{role.permissionCount} quyền</span>
                            <span>•</span>
                            <span>{role.userCount} người dùng</span>
                          </div>
                        </div>

                        <div
                          className="flex shrink-0 items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditModal(role)}
                            aria-label={`Sửa ${role.name}`}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={role.isSystem}
                            onClick={() => void handleDeleteRole(role)}
                            aria-label={`Xóa ${role.name}`}
                            title={role.isSystem ? "Không thể xóa vai trò hệ thống" : "Xóa vai trò"}
                          >
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-caption text-muted-foreground">
                <span>
                  Trang {page} / {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Trước
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Sau
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Permission matrix */}
        <Card className="xl:col-span-7">
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>
                {selectedRole ? `Ma trận quyền — ${selectedRole.name} (${selectedRole.code})` : "Ma trận Phân quyền"}
              </CardTitle>
              <CardDescription>
                {selectedRole
                  ? "Thay đổi sẽ xóa cache phân quyền và có hiệu lực ngay ở request tiếp theo."
                  : "Chọn một vai trò ở cột bên trái để xem và chỉnh sửa quyền hạn."}
              </CardDescription>
            </div>
            {selectedRole && (
              <Button onClick={() => void handleSavePermissions()} disabled={savingPermissions}>
                <Save />
                {savingPermissions ? "Đang lưu..." : "Lưu phân quyền"}
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {loadingDetail ? (
              <p className="py-8 text-center text-small text-muted-foreground">Đang tải ma trận quyền...</p>
            ) : !selectedRole ? (
              <div className="rounded-md border border-dashed border-border p-8 text-center text-small text-muted-foreground">
                Chưa chọn vai trò. Hãy bấm vào một vai trò trong danh sách bên trái.
              </div>
            ) : (
              <div className="space-y-4">
                {permissionGroups.map((group) => {
                  const allChecked =
                    group.permissions.length > 0 &&
                    group.permissions.every((p) => checkedPermissions.has(p.id))
                  return (
                    <div key={group.module} className="rounded-md border border-border bg-card p-3">
                      <div className="mb-2 flex items-center justify-between border-b border-border pb-2">
                        <span className="font-semibold text-foreground">{group.module}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleModulePermissions(group)}
                        >
                          {allChecked ? "Bỏ chọn nhóm" : "Chọn tất cả"}
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {group.permissions.map((perm) => {
                          const isChecked = checkedPermissions.has(perm.id)
                          const isLockedAdminManage =
                            selectedRole.code === "ADMIN" && perm.code === "roles.manage"
                          return (
                            <label
                              key={perm.id}
                              className={`flex items-start gap-2.5 rounded-md border p-2.5 text-small cursor-pointer ${
                                isChecked
                                  ? "border-primary/40 bg-accent/50"
                                  : "border-border hover:bg-muted/30"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                disabled={isLockedAdminManage}
                                onChange={() => togglePermission(perm.id)}
                                className="mt-0.5 size-4 accent-primary"
                              />
                              <div className="min-w-0">
                                <div className="font-medium text-foreground">{perm.code}</div>
                                <div className="text-caption text-muted-foreground">
                                  {perm.description}
                                </div>
                              </div>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create / Edit Role Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>{editingRole ? "Cập nhật vai trò" : "Tạo vai trò mới"}</SheetTitle>
            <SheetDescription>
              {editingRole?.isSystem
                ? "Vai trò hệ thống chỉ cho phép đổi tên hiển thị; mã và phạm vi bị khóa."
                : "Nhập thông tin vai trò và chọn phạm vi áp dụng."}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmitRole} className="mt-4 space-y-4 px-4">
            <div className="space-y-1.5">
              <Label htmlFor="role-code">Mã vai trò</Label>
              <Input
                id="role-code"
                required
                disabled={Boolean(editingRole?.isSystem)}
                value={formCode}
                onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                placeholder="VD: CLUB_LEADER"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="role-name">Tên vai trò</Label>
              <Input
                id="role-name"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="VD: Chủ nhiệm CLB"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="role-scope">Phạm vi (Scope Type)</Label>
              <select
                id="role-scope"
                disabled={Boolean(editingRole?.isSystem)}
                value={formScope}
                onChange={(e) => setFormScope(e.target.value as RoleScopeType)}
                className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-control text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                {SCOPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setSheetOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={submittingForm}>
                {submittingForm ? "Đang lưu..." : editingRole ? "Lưu thay đổi" : "Tạo vai trò"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}
