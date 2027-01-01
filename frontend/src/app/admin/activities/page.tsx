"use client"

import * as React from "react"
import Link from "next/link"
import {
  Archive,
  Ban,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Plus,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import { signalRClient } from "@/lib/signalr-client"
import {
  ACTIVITY_STATUS_LABELS,
  activityService,
  type ActivityDetail,
  type ActivityStatus,
  type ActivitySummary,
  type ActivityWhitelistRule,
  type CreateActivityPayload,
} from "@/services/activity-service"
import {
  catalogService,
  type ActivityCategory,
  type ClassRoom,
  type Cohort,
  type Faculty,
  type Semester,
} from "@/services/catalog-service"
import {
  userService,
  type LookupRole,
  type UserListItem,
} from "@/services/user-service"
import { MapPicker } from "@/components/maps/map-picker"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DateRangePicker, type DateRange } from "@/components/ui/date-picker"
import { FileUpload, type FileUploadItem } from "@/components/ui/file-upload"
import { PageHead } from "@/components/ui/page-chrome"
import { DateTimePicker, TimePicker } from "@/components/ui/time-picker"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

interface ActivityFormState {
  title: string
  description: string
  coverImageUrl: string
  facultyId: string
  organizerUnitName: string
  semesterId: string
  categoryId: string
  locationName: string
  latitude: number
  longitude: number
  geofenceRadiusMeters: number
  startTime: string
  endTime: string
  registrationOpenAt: string
  registrationCloseAt: string
  maxParticipants: number
  socialWorkDays: number
  isMandatory: boolean
  targetScopeType: "SCHOOL" | "FACULTY" | "COHORT" | "CLASS"
  targetScopeValues: string
  whitelists: ActivityWhitelistRule[]
}

function toLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toIsoOrNull(localVal: string): string | null {
  if (!localVal) return null
  const d = new Date(localVal)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

function createEmptyForm(semesterId = "", categoryId = ""): ActivityFormState {
  const now = new Date()
  const open = new Date(now.getTime() + 24 * 3600 * 1000)
  const close = new Date(now.getTime() + 5 * 24 * 3600 * 1000)
  const start = new Date(now.getTime() + 6 * 24 * 3600 * 1000)
  const end = new Date(start.getTime() + 4 * 3600 * 1000)

  return {
    title: "",
    description: "",
    coverImageUrl: "",
    facultyId: "",
    organizerUnitName: "",
    semesterId,
    categoryId,
    locationName: "Trường Đại học Đồng Tháp",
    latitude: 10.456789,
    longitude: 105.634567,
    geofenceRadiusMeters: 100,
    startTime: toLocalDateTimeInput(start.toISOString()),
    endTime: toLocalDateTimeInput(end.toISOString()),
    registrationOpenAt: toLocalDateTimeInput(open.toISOString()),
    registrationCloseAt: toLocalDateTimeInput(close.toISOString()),
    maxParticipants: 100,
    socialWorkDays: 0.5,
    isMandatory: false,
    targetScopeType: "SCHOOL",
    targetScopeValues: "",
    whitelists: [],
  }
}

export default function AdminActivitiesPage() {
  const { hasPermission } = useAuth()
  const canCreate = hasPermission("activities.create")
  const canManage = hasPermission("activities.manage")
  const canApprove = hasPermission("activities.approve")

  const [tab, setTab] = React.useState<"all" | "pending" | "archived">("all")
  const [search, setSearch] = React.useState("")
  const [items, setItems] = React.useState<ActivitySummary[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)

  const [faculties, setFaculties] = React.useState<Faculty[]>([])
  const [cohorts, setCohorts] = React.useState<Cohort[]>([])
  const [classes, setClasses] = React.useState<ClassRoom[]>([])
  const [roles, setRoles] = React.useState<LookupRole[]>([])
  const [users, setUsers] = React.useState<UserListItem[]>([])
  const [semesters, setSemesters] = React.useState<Semester[]>([])
  const [categories, setCategories] = React.useState<ActivityCategory[]>([])

  const [formOpen, setFormOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [form, setForm] = React.useState<ActivityFormState>(() => createEmptyForm())
  const [formError, setFormError] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)
  const [uploadingCover, setUploadingCover] = React.useState(false)
  const [coverFiles, setCoverFiles] = React.useState<FileUploadItem[]>([])
  const [coverPreviewUrl, setCoverPreviewUrl] = React.useState<string | null>(null)

  const [actionDialog, setActionDialog] = React.useState<{
    type: "cancel" | "reject" | "delete"
    activity: ActivitySummary
  } | null>(null)
  const [actionReason, setActionReason] = React.useState("")
  const [actionSubmitting, setActionSubmitting] = React.useState(false)
  const [actionError, setActionError] = React.useState<string | null>(null)

  React.useEffect(() => {
    Promise.all([
      catalogService.getFaculties({ page: 1, pageSize: 100 }).catch(() => null),
      catalogService.getCohorts({ page: 1, pageSize: 100 }).catch(() => null),
      catalogService.getClasses({ page: 1, pageSize: 200 }).catch(() => null),
      userService.getLookupRoles().catch(() => null),
      userService.getUsers({ page: 1, pageSize: 100 }).catch(() => null),
      catalogService.getSemesters({ page: 1, pageSize: 100 }).catch(() => null),
      catalogService.getActivityCategories({ page: 1, pageSize: 100 }).catch(() => null),
    ]).then(([fRes, coRes, clRes, rRes, uRes, sRes, cRes]) => {
      if (fRes) setFaculties(fRes.items)
      if (coRes) setCohorts(coRes.items)
      if (clRes) setClasses(clRes.items)
      if (rRes) setRoles(rRes.items)
      if (uRes) setUsers(uRes.items)
      if (sRes) setSemesters(sRes.items)
      if (cRes) setCategories(cRes.items)
    })
  }, [])

  const [reloadTick, setReloadTick] = React.useState(0)
  const triggerReload = React.useCallback(() => setReloadTick((t) => t + 1), [])

  React.useEffect(() => {
    const offChanged = signalRClient.on("ActivitiesChanged", triggerReload)
    const offSlots = signalRClient.on("ActivitySlotsUpdated", triggerReload)
    const offCancelled = signalRClient.on("ActivityCancelled", triggerReload)
    return () => {
      offChanged()
      offSlots()
      offCancelled()
    }
  }, [triggerReload])

  React.useEffect(() => {
    let active = true
    const req =
      tab === "archived"
        ? activityService.getArchivedActivities({ search: search.trim() || undefined, page: 1, pageSize: 30 })
        : activityService.getActivities({
            search: search.trim() || undefined,
            status: tab === "pending" ? "PENDING" : undefined,
            page: 1,
            pageSize: 30,
          })

    req
      .then((res) => {
        if (!active) return
        setItems(res.items)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof ApiError ? err.message : "Không thể tải danh sách hoạt động.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [tab, search, reloadTick])

  const openCreateForm = () => {
    setEditingId(null)
    setForm(createEmptyForm(semesters[0]?.id ?? "", categories[0]?.id ?? ""))
    setCoverFiles([])
    setCoverPreviewUrl(null)
    setFormError(null)
    setFormOpen(true)
    setError(null)
    setNotice(null)
  }

  const openEditForm = async (id: string) => {
    setError(null)
    setNotice(null)
    setFormError(null)
    try {
      const detail: ActivityDetail = await activityService.getById(id)
      const scopeType = detail.targetScope?.type ?? "SCHOOL"
      const scopeValues =
        scopeType === "FACULTY"
          ? (detail.targetScope?.facultyIds ?? []).join(", ")
          : scopeType === "COHORT"
            ? (detail.targetScope?.cohortCodes ?? []).join(", ")
            : scopeType === "CLASS"
              ? (detail.targetScope?.classCodes ?? []).join(", ")
              : ""

      setEditingId(detail.id)
      setCoverFiles([])
      setCoverPreviewUrl(detail.coverImageUrl && /^https?:\/\//i.test(detail.coverImageUrl) ? detail.coverImageUrl : null)
      setForm({
        title: detail.title,
        description: detail.description ?? "",
        coverImageUrl: detail.coverImageUrl ?? "",
        facultyId: detail.facultyId ?? "",
        organizerUnitName: detail.organizerUnitName ?? "",
        semesterId: detail.semesterId,
        categoryId: detail.categoryId,
        locationName: detail.locationName,
        latitude: detail.latitude,
        longitude: detail.longitude,
        geofenceRadiusMeters: detail.geofenceRadiusMeters,
        startTime: toLocalDateTimeInput(detail.startTime),
        endTime: toLocalDateTimeInput(detail.endTime),
        registrationOpenAt: toLocalDateTimeInput(detail.registrationOpenAt),
        registrationCloseAt: toLocalDateTimeInput(detail.registrationCloseAt),
        maxParticipants: detail.maxParticipants,
        socialWorkDays: detail.socialWorkDays,
        isMandatory: detail.isMandatory,
        targetScopeType: scopeType,
        targetScopeValues: scopeValues,
        whitelists: detail.whitelists.map((w) => ({
          ...w,
          earlyAccessStartAt: toLocalDateTimeInput(w.earlyAccessStartAt),
        })),
      })
      setFormOpen(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải thông tin hoạt động.")
    }
  }

  const parseLocalDate = (val: string): Date | undefined => {
    if (!val) return undefined
    const [datePart] = val.split("T")
    if (!datePart) return undefined
    const [y, m, d] = datePart.split("-").map(Number)
    if (!y || !m || !d) return undefined
    return new Date(y, m - 1, d)
  }

  const getTimePart = (val: string, fallback: string): string => {
    const parts = val.split("T")
    return parts[1]?.slice(0, 5) || fallback
  }

  const combineDateAndTime = (date: Date | undefined, time: string): string => {
    if (!date) return ""
    const pad = (n: number) => String(n).padStart(2, "0")
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${time || "00:00"}`
  }

  const handleRegistrationRangeChange = (range: DateRange | undefined) => {
    setForm((prev) => ({
      ...prev,
      registrationOpenAt: combineDateAndTime(range?.from, getTimePart(prev.registrationOpenAt, "07:00")),
      registrationCloseAt: combineDateAndTime(range?.to ?? range?.from, getTimePart(prev.registrationCloseAt, "23:59")),
    }))
  }

  const handleActivityRangeChange = (range: DateRange | undefined) => {
    setForm((prev) => ({
      ...prev,
      startTime: combineDateAndTime(range?.from, getTimePart(prev.startTime, "07:00")),
      endTime: combineDateAndTime(range?.to ?? range?.from, getTimePart(prev.endTime, "11:00")),
    }))
  }

  const handleCoverFilesAdded = async (added: FileUploadItem[]) => {
    const item = added[0]
    if (!item) return
    setUploadingCover(true)
    setFormError(null)
    setCoverFiles([{ ...item, progress: 25 }])

    if (item.file.type.startsWith("image/")) {
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setCoverPreviewUrl(reader.result)
        }
      }
      reader.readAsDataURL(item.file)
    }

    const progressTimer = window.setInterval(() => {
      setCoverFiles((prev) =>
        prev.map((f) =>
          f.id === item.id && (f.progress ?? 0) < 85
            ? { ...f, progress: Math.min(85, (f.progress ?? 25) + 15) }
            : f,
        ),
      )
    }, 180)

    try {
      const targetId =
        editingId ||
        (typeof crypto !== "undefined" ? crypto.randomUUID() : "00000000-0000-0000-0000-000000000001")
      const uploaded = await activityService.uploadCover(item.file, targetId)
      const uploadedPath = uploaded.objectPath || uploaded.publicUrl || uploaded.path || ""
      setForm((prev) => ({ ...prev, coverImageUrl: uploadedPath }))
      setCoverFiles([{ ...item, progress: undefined }])
      setNotice("Đã tải ảnh bìa lên thành công.")
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Tải ảnh bìa thất bại."
      setCoverFiles([{ ...item, error: msg }])
      setFormError(msg)
    } finally {
      window.clearInterval(progressTimer)
      setUploadingCover(false)
    }
  }

  const buildPayload = (isDraft: boolean): CreateActivityPayload => {
    const rawValues = form.targetScopeValues
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)

    const targetScope =
      form.targetScopeType === "SCHOOL"
        ? { type: "SCHOOL" as const }
        : form.targetScopeType === "FACULTY"
          ? { type: "FACULTY" as const, facultyIds: rawValues }
          : form.targetScopeType === "COHORT"
            ? { type: "COHORT" as const, cohortCodes: rawValues }
            : { type: "CLASS" as const, classCodes: rawValues }

    return {
      title: (form.title ?? "").trim(),
      description: (form.description ?? "").trim() || null,
      coverImageUrl: (form.coverImageUrl ?? "").trim() || null,
      facultyId: form.facultyId || null,
      organizerUnitName: (form.organizerUnitName ?? "").trim() || null,
      semesterId: form.semesterId,
      categoryId: form.categoryId,
      locationName: form.locationName.trim(),
      latitude: form.latitude,
      longitude: form.longitude,
      geofenceRadiusMeters: form.geofenceRadiusMeters,
      startTime: toIsoOrNull(form.startTime) ?? new Date().toISOString(),
      endTime: toIsoOrNull(form.endTime) ?? new Date().toISOString(),
      registrationOpenAt: toIsoOrNull(form.registrationOpenAt),
      registrationCloseAt: toIsoOrNull(form.registrationCloseAt),
      maxParticipants: Number(form.maxParticipants),
      socialWorkDays: Number(form.socialWorkDays),
      isMandatory: form.isMandatory,
      isDraft,
      targetScope,
      whitelists: form.whitelists
        .filter((w) => w.targetValue.trim())
        .map((w) => ({
          ruleType: w.ruleType,
          targetValue: w.targetValue.trim(),
          earlyAccessStartAt: toIsoOrNull(w.earlyAccessStartAt ?? ""),
          isSeparateQuota: w.isSeparateQuota,
          separateQuotaLimit: w.isSeparateQuota && w.separateQuotaLimit ? Number(w.separateQuotaLimit) : null,
        })),
    }
  }

  const handleSave = async (isDraft: boolean) => {
    setFormError(null)
    setError(null)
    setNotice(null)

    if (!form.title.trim()) {
      setFormError("Vui lòng nhập tên hoạt động.")
      return
    }
    if (!form.semesterId) {
      setFormError("Vui lòng chọn học kỳ cho hoạt động.")
      return
    }
    if (!form.categoryId) {
      setFormError("Vui lòng chọn loại hoạt động.")
      return
    }
    if (!form.locationName.trim()) {
      setFormError("Vui lòng nhập tên địa điểm tổ chức.")
      return
    }
    const startMs = new Date(form.startTime).getTime()
    const endMs = new Date(form.endTime).getTime()
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      setFormError("Thời gian kết thúc phải lớn hơn thời gian bắt đầu.")
      return
    }
    if (!Number.isFinite(Number(form.maxParticipants)) || Number(form.maxParticipants) <= 0) {
      setFormError("Số lượng tham gia tối đa phải lớn hơn 0.")
      return
    }
    if (!Number.isFinite(Number(form.socialWorkDays)) || Number(form.socialWorkDays) <= 0) {
      setFormError("Số ngày CTXH quy đổi phải lớn hơn 0.")
      return
    }

    setSubmitting(true)
    try {
      const payload = buildPayload(isDraft)
      if (editingId) {
        const { isDraft: _ignored, ...updatePayload } = payload
        void _ignored
        await activityService.update(editingId, updatePayload)
        setNotice("Đã cập nhật hoạt động thành công.")
      } else {
        const created = await activityService.create(payload)
        setNotice(
          created.status === "DRAFT"
            ? "Đã lưu bản nháp hoạt động."
            : created.status === "PENDING"
              ? "Đã gửi hoạt động chờ duyệt."
              : "Đã công bố hoạt động thành công.",
        )
      }
      setFormOpen(false)
      triggerReload()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Lưu hoạt động thất bại.")
    } finally {
      setSubmitting(false)
    }
  }

  const openActionDialog = (type: "cancel" | "reject" | "delete", activity: ActivitySummary) => {
    setActionDialog({ type, activity })
    setActionReason("")
    setActionError(null)
  }

  const handleConfirmActionDialog = async () => {
    if (!actionDialog) return
    const { type, activity } = actionDialog

    if ((type === "cancel" || type === "reject") && !actionReason.trim()) {
      setActionError(type === "cancel" ? "Vui lòng nhập lý do hủy hoạt động." : "Vui lòng nhập lý do từ chối hoạt động.")
      return
    }

    setActionSubmitting(true)
    setActionError(null)
    try {
      if (type === "cancel") {
        await activityService.cancel(activity.id, actionReason.trim())
        setNotice("Đã hủy hoạt động thành công.")
      } else if (type === "reject") {
        await activityService.reject(activity.id, actionReason.trim())
        setNotice("Đã từ chối hoạt động.")
      } else {
        await activityService.delete(activity.id)
        setNotice("Đã xóa hoạt động.")
      }
      setActionDialog(null)
      triggerReload()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Thao tác thất bại.")
    } finally {
      setActionSubmitting(false)
    }
  }

  const runAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    setError(null)
    setNotice(null)
    try {
      await fn()
      setNotice(successMsg)
      triggerReload()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Thao tác thất bại.")
    }
  }

  const canDeleteStatus = (status: ActivityStatus) =>
    status === "DRAFT" || status === "PENDING" || status === "REJECTED"

  return (
    <div className="space-y-5">
      <PageHead
        title="Quản lý Hoạt động CTXH"
        description="Tạo mới, chọn tọa độ trên Google Maps, duyệt hoạt động theo phạm vi Khoa và theo dõi kho lưu trữ."
        actions={
          canCreate ? (
            <Button type="button" size="sm" onClick={openCreateForm}>
              <Plus />
              Tạo hoạt động mới
            </Button>
          ) : undefined
        }
      />

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Thông báo lỗi</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {notice && (
        <Alert>
          <AlertTitle>Thành công</AlertTitle>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="activity-form-modal-title"
        >
          <Card className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden bg-card shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border py-4">
              <div>
                <CardTitle id="activity-form-modal-title">
                  {editingId ? "Chỉnh sửa hoạt động CTXH" : "Tạo hoạt động CTXH mới"}
                </CardTitle>
                <CardDescription>
                  Điền đầy đủ thời gian, tọa độ địa điểm, đối tượng áp dụng và quy tắc Whitelist (nếu có).
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setFormOpen(false)}
                disabled={submitting}
                aria-label="Đóng hộp thoại"
              >
                <X className="size-4" />
              </Button>
            </CardHeader>
            <CardContent className="flex-1 space-y-5 overflow-y-auto p-5">
              {formError && (
                <Alert variant="destructive">
                  <AlertTitle>Không thể lưu hoạt động</AlertTitle>
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="act-title">Tên hoạt động *</Label>
                <Input
                  id="act-title"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Ví dụ: Ngày Chủ nhật xanh - Dọn vệ sinh khuôn viên"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="act-desc">Mô tả</Label>
                <textarea
                  id="act-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full rounded-md border border-input bg-card px-3 py-2 text-small text-foreground"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-faculty">Khoa phụ trách</Label>
                <select
                  id="act-faculty"
                  value={form.facultyId}
                  onChange={(e) => setForm((p) => ({ ...p, facultyId: e.target.value }))}
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-small text-foreground"
                >
                  <option value="">Cấp Trường / Đơn vị ngoài</option>
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-unit">Tên đơn vị tổ chức</Label>
                <Input
                  id="act-unit"
                  value={form.organizerUnitName}
                  onChange={(e) => setForm((p) => ({ ...p, organizerUnitName: e.target.value }))}
                  placeholder="Đoàn Khoa CNTT / Hội Chữ thập đỏ..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-semester">Học kỳ *</Label>
                <select
                  id="act-semester"
                  value={form.semesterId}
                  onChange={(e) => setForm((p) => ({ ...p, semesterId: e.target.value }))}
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-small text-foreground"
                >
                  <option value="">-- Chọn học kỳ --</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-category">Loại hoạt động *</Label>
                <select
                  id="act-category"
                  value={form.categoryId}
                  onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-small text-foreground"
                >
                  <option value="">-- Chọn loại hoạt động --</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label>Thời gian mở – đóng đăng ký</Label>
                <DateRangePicker
                  value={{
                    from: parseLocalDate(form.registrationOpenAt),
                    to: parseLocalDate(form.registrationCloseAt),
                  }}
                  onChange={handleRegistrationRangeChange}
                  placeholder="Chọn ngày mở – đóng đăng ký"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-caption text-muted-foreground">Giờ mở</Label>
                    <TimePicker
                      aria-label="Giờ mở đăng ký"
                      value={getTimePart(form.registrationOpenAt, "07:00")}
                      onValueChange={(nextTime) =>
                        setForm((p) => ({
                          ...p,
                          registrationOpenAt: combineDateAndTime(
                            parseLocalDate(p.registrationOpenAt) ?? new Date(),
                            nextTime,
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-caption text-muted-foreground">Giờ đóng</Label>
                    <TimePicker
                      aria-label="Giờ đóng đăng ký"
                      value={getTimePart(form.registrationCloseAt, "23:55")}
                      onValueChange={(nextTime) =>
                        setForm((p) => ({
                          ...p,
                          registrationCloseAt: combineDateAndTime(
                            parseLocalDate(p.registrationCloseAt) ?? parseLocalDate(p.registrationOpenAt) ?? new Date(),
                            nextTime,
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Thời gian bắt đầu – kết thúc diễn ra *</Label>
                <DateRangePicker
                  value={{
                    from: parseLocalDate(form.startTime),
                    to: parseLocalDate(form.endTime),
                  }}
                  onChange={handleActivityRangeChange}
                  placeholder="Chọn ngày bắt đầu – kết thúc"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-caption text-muted-foreground">Giờ bắt đầu</Label>
                    <TimePicker
                      aria-label="Giờ bắt đầu diễn ra"
                      value={getTimePart(form.startTime, "07:00")}
                      onValueChange={(nextTime) =>
                        setForm((p) => ({
                          ...p,
                          startTime: combineDateAndTime(
                            parseLocalDate(p.startTime) ?? new Date(),
                            nextTime,
                          ),
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-caption text-muted-foreground">Giờ kết thúc</Label>
                    <TimePicker
                      aria-label="Giờ kết thúc diễn ra"
                      value={getTimePart(form.endTime, "11:00")}
                      onValueChange={(nextTime) =>
                        setForm((p) => ({
                          ...p,
                          endTime: combineDateAndTime(
                            parseLocalDate(p.endTime) ?? parseLocalDate(p.startTime) ?? new Date(),
                            nextTime,
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-max">Số lượng tối đa *</Label>
                <Input
                  id="act-max"
                  type="number"
                  min={1}
                  value={form.maxParticipants}
                  onChange={(e) => setForm((p) => ({ ...p, maxParticipants: Number(e.target.value) }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-days">Số ngày CTXH *</Label>
                <Input
                  id="act-days"
                  type="number"
                  step="0.5"
                  min={0.5}
                  value={form.socialWorkDays}
                  onChange={(e) => setForm((p) => ({ ...p, socialWorkDays: Number(e.target.value) }))}
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label>Ảnh bìa hoạt động (Tệp đính kèm)</Label>
                <FileUpload
                  value={coverFiles}
                  onValueChange={(next) => {
                    setCoverFiles(next)
                    if (next.length === 0) {
                      setCoverPreviewUrl(null)
                      setForm((prev) => ({ ...prev, coverImageUrl: "" }))
                    }
                  }}
                  onFilesAdded={(added) => void handleCoverFilesAdded(added)}
                  accept="image/*"
                  maxSize={5 * 1024 * 1024}
                  maxFiles={1}
                  multiple={false}
                  disabled={uploadingCover}
                  title="Kéo thả ảnh bìa vào đây hoặc"
                  actionLabel="chọn từ máy tính"
                />
                {coverPreviewUrl && (
                  <div className="overflow-hidden rounded-lg border border-border bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverPreviewUrl}
                      alt="Xem trước ảnh bìa hoạt động"
                      className="h-44 w-full object-cover"
                    />
                  </div>
                )}
                {form.coverImageUrl && !uploadingCover && (
                  <p className="text-caption text-emerald-700 font-medium">
                    {coverFiles.length > 0
                      ? "Đã tải ảnh bìa lên thành công — sẵn sàng lưu/đăng hoạt động."
                      : "Đã có ảnh bìa hiện tại — tải tệp mới nếu bạn muốn thay thế."}
                  </p>
                )}
              </div>
            </div>

            <Separator />

            {/* Location & MapPicker */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="act-location">Tên địa điểm *</Label>
                <Input
                  id="act-location"
                  value={form.locationName}
                  onChange={(e) => setForm((p) => ({ ...p, locationName: e.target.value }))}
                  placeholder="Sân chính Khu A — Trường ĐH Đồng Tháp"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Label htmlFor="act-location-search" className="text-muted-foreground">
                    Tìm kiếm địa điểm
                  </Label>
                  <Badge variant="secondary">Coming soon</Badge>
                </div>
                <Input
                  id="act-location-search"
                  value=""
                  disabled
                  readOnly
                  placeholder="Coming soon — Tìm kiếm địa điểm trực tiếp trên bản đồ"
                  className="cursor-not-allowed bg-secondary text-muted-foreground"
                />
              </div>
              <MapPicker
                latitude={form.latitude}
                longitude={form.longitude}
                radiusMeters={form.geofenceRadiusMeters}
                onChange={({ latitude, longitude, radiusMeters }) =>
                  setForm((p) => ({ ...p, latitude, longitude, geofenceRadiusMeters: radiusMeters }))
                }
              />
            </div>

            <Separator />

            {/* Mandatory & Target Scope */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <label className="flex items-center gap-2 text-small font-medium">
                <input
                  type="checkbox"
                  checked={form.isMandatory}
                  onChange={(e) => setForm((p) => ({ ...p, isMandatory: e.target.checked }))}
                />
                Hoạt động bắt buộc (tự động gán SV)
              </label>

              <div className="space-y-1.5">
                <Label htmlFor="act-scope-type">Đối tượng áp dụng</Label>
                <select
                  id="act-scope-type"
                  value={form.targetScopeType}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      targetScopeType: e.target.value as ActivityFormState["targetScopeType"],
                      targetScopeValues: "",
                    }))
                  }
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-small text-foreground"
                >
                  <option value="SCHOOL">Toàn trường</option>
                  <option value="FACULTY">Theo Khoa</option>
                  <option value="COHORT">Theo Khóa</option>
                  <option value="CLASS">Theo Lớp</option>
                </select>
              </div>

              {form.targetScopeType !== "SCHOOL" && (() => {
                const selectedValues = form.targetScopeValues
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)

                const toggleScopeValue = (val: string) => {
                  const next = selectedValues.includes(val)
                    ? selectedValues.filter((v) => v !== val)
                    : [...selectedValues, val]
                  setForm((p) => ({ ...p, targetScopeValues: next.join(", ") }))
                }

                const options: { value: string; label: string; sub?: string }[] =
                  form.targetScopeType === "FACULTY"
                    ? faculties.map((f) => ({ value: f.id, label: f.name, sub: f.code }))
                    : form.targetScopeType === "COHORT"
                      ? cohorts.map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }))
                      : classes.map((cl) => ({
                          value: cl.code,
                          label: `${cl.code} — ${cl.name}`,
                          sub: cl.facultyCode || cl.facultyName,
                        }))

                const scopeLabel =
                  form.targetScopeType === "FACULTY"
                    ? "Chọn Khoa áp dụng"
                    : form.targetScopeType === "COHORT"
                      ? "Chọn Khóa áp dụng"
                      : "Chọn Lớp áp dụng"

                return (
                  <div className="space-y-1.5 md:col-span-3">
                    <div className="flex items-center justify-between gap-2">
                      <Label>{scopeLabel}</Label>
                      <span className="text-caption text-muted-foreground">
                        Đã chọn: <strong className="text-foreground">{selectedValues.length}</strong>
                      </span>
                    </div>
                    {options.length === 0 ? (
                      <p className="rounded-md border border-border bg-secondary px-3 py-2 text-caption text-muted-foreground">
                        Chưa có dữ liệu danh mục phù hợp.
                      </p>
                    ) : (
                      <div className="max-h-44 overflow-y-auto rounded-md border border-input bg-card p-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                        {options.map((opt) => {
                          const checked = selectedValues.includes(opt.value)
                          return (
                            <label
                              key={opt.value}
                              className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-small transition-colors ${
                                checked
                                  ? "border-primary bg-accent text-primary font-medium"
                                  : "border-border bg-background text-foreground hover:bg-secondary"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleScopeValue(opt.value)}
                                className="accent-primary"
                              />
                              <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                              {opt.sub && (
                                <span className="shrink-0 text-micro text-muted-foreground">
                                  {opt.sub}
                                </span>
                              )}
                            </label>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>

            <Separator />

            {/* Whitelist Builder */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-control font-semibold">Danh sách ưu tiên (Whitelist)</h3>
                  <p className="text-caption text-muted-foreground">
                    Mở đăng ký sớm theo Khóa/Khoa/Role/User hoặc cấu hình suất riêng.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      whitelists: [
                        ...p.whitelists,
                        {
                          ruleType: "COHORT",
                          targetValue: "",
                          earlyAccessStartAt: "",
                          isSeparateQuota: false,
                          separateQuotaLimit: null,
                        },
                      ],
                    }))
                  }
                >
                  <Plus />
                  Thêm quy tắc
                </Button>
              </div>

              {form.whitelists.map((rule, index) => {
                const whitelistOptions: { value: string; label: string }[] =
                  rule.ruleType === "COHORT"
                    ? cohorts.map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }))
                    : rule.ruleType === "FACULTY"
                      ? faculties.map((f) => ({ value: f.id, label: `${f.name} (${f.code})` }))
                      : rule.ruleType === "ROLE"
                        ? roles.map((r) => ({ value: r.code, label: `${r.name} (${r.code})` }))
                        : users.map((u) => ({
                            value: u.id,
                            label: `${u.fullName}${u.studentCode ? ` (${u.studentCode})` : ` (${u.email})`}`,
                          }))

                const earlyAccessDate = rule.earlyAccessStartAt
                  ? (() => {
                      const d = new Date(rule.earlyAccessStartAt)
                      return Number.isNaN(d.getTime()) ? undefined : d
                    })()
                  : undefined

                return (
                  <div key={index} className="space-y-3 rounded-md border border-border bg-secondary/30 p-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[150px_1fr_auto]">
                      <select
                        aria-label="Loại đối tượng ưu tiên"
                        value={rule.ruleType}
                        onChange={(e) =>
                          setForm((p) => {
                            const next = [...p.whitelists]
                            next[index] = {
                              ...next[index],
                              ruleType: e.target.value as ActivityWhitelistRule["ruleType"],
                              targetValue: "",
                            }
                            return { ...p, whitelists: next }
                          })
                        }
                        className="h-9 rounded-md border border-input bg-card px-2.5 text-small text-foreground"
                      >
                        <option value="COHORT">Khóa học</option>
                        <option value="FACULTY">Khoa</option>
                        <option value="ROLE">Vai trò</option>
                        <option value="USER">Người dùng</option>
                      </select>

                      <select
                        aria-label="Chọn giá trị đối tượng ưu tiên"
                        value={rule.targetValue}
                        onChange={(e) =>
                          setForm((p) => {
                            const next = [...p.whitelists]
                            next[index] = { ...next[index], targetValue: e.target.value }
                            return { ...p, whitelists: next }
                          })
                        }
                        className="h-9 w-full min-w-0 rounded-md border border-input bg-card px-2.5 text-small text-foreground"
                      >
                        <option value="">
                          {rule.ruleType === "COHORT"
                            ? "-- Chọn khóa học --"
                            : rule.ruleType === "FACULTY"
                              ? "-- Chọn khoa --"
                              : rule.ruleType === "ROLE"
                                ? "-- Chọn vai trò --"
                                : "-- Chọn người dùng --"}
                        </option>
                        {whitelistOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            whitelists: p.whitelists.filter((_, i) => i !== index),
                          }))
                        }
                      >
                        Xóa
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-end gap-3">
                      <div className="space-y-1">
                        <span className="block text-caption text-muted-foreground">Thời gian mở đăng ký sớm</span>
                        <DateTimePicker
                          className="w-auto sm:flex-nowrap [&>[data-slot=time-picker]]:sm:w-40 [&>button]:sm:w-40 [&>button]:sm:flex-none"
                          value={earlyAccessDate}
                          onChange={(nextDate) =>
                            setForm((p) => {
                              const next = [...p.whitelists]
                              next[index] = {
                                ...next[index],
                                earlyAccessStartAt: nextDate ? toLocalDateTimeInput(nextDate.toISOString()) : "",
                              }
                              return { ...p, whitelists: next }
                            })
                          }
                        />
                      </div>

                      <label className="flex h-9 items-center gap-1.5 text-small font-medium whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={rule.isSeparateQuota}
                          onChange={(e) =>
                            setForm((p) => {
                              const next = [...p.whitelists]
                              next[index] = { ...next[index], isSeparateQuota: e.target.checked }
                              return { ...p, whitelists: next }
                            })
                          }
                        />
                        Suất riêng
                      </label>

                      <div className="w-28 space-y-1">
                        <span className="block text-caption text-muted-foreground">Giới hạn suất</span>
                        <Input
                          type="number"
                          min={1}
                          disabled={!rule.isSeparateQuota}
                          value={rule.separateQuotaLimit ?? ""}
                          placeholder="Số suất"
                          onChange={(e) =>
                            setForm((p) => {
                              const next = [...p.whitelists]
                              next[index] = {
                                ...next[index],
                                separateQuotaLimit: e.target.value ? Number(e.target.value) : null,
                              }
                              return { ...p, whitelists: next }
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            </CardContent>
            <div className="flex flex-wrap justify-end gap-2 border-t border-border bg-card px-5 py-3">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={submitting}>
                Đóng
              </Button>
              {!editingId && (
                <Button type="button" variant="secondary" onClick={() => void handleSave(true)} disabled={submitting}>
                  Lưu Nháp
                </Button>
              )}
              <Button type="button" onClick={() => void handleSave(false)} disabled={submitting}>
                {submitting ? "Đang lưu..." : editingId ? "Lưu thay đổi" : "Đăng / Gửi duyệt"}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {actionDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="activity-action-modal-title"
        >
          <Card className="w-full max-w-md bg-card shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border py-4">
              <div>
                <CardTitle id="activity-action-modal-title">
                  {actionDialog.type === "cancel"
                    ? "Xác nhận hủy hoạt động"
                    : actionDialog.type === "reject"
                      ? "Từ chối duyệt hoạt động"
                      : "Xác nhận xóa hoạt động"}
                </CardTitle>
                <CardDescription className="mt-1">
                  {actionDialog.activity.title}
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setActionDialog(null)}
                disabled={actionSubmitting}
                aria-label="Đóng"
              >
                <X className="size-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              {actionError && (
                <Alert variant="destructive">
                  <AlertDescription>{actionError}</AlertDescription>
                </Alert>
              )}

              {actionDialog.type === "delete" ? (
                <p className="text-small text-muted-foreground">
                  Bạn có chắc chắn muốn xóa vĩnh viễn hoạt động{" "}
                  <span className="font-semibold text-foreground">&ldquo;{actionDialog.activity.title}&rdquo;</span>?
                  Hành động này không thể hoàn tác.
                </p>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="action-reason-input">
                    {actionDialog.type === "cancel"
                      ? "Lý do hủy hoạt động (sẽ hủy tất cả đăng ký liên quan) *"
                      : "Lý do từ chối hoạt động *"}
                  </Label>
                  <textarea
                    id="action-reason-input"
                    rows={3}
                    value={actionReason}
                    onChange={(e) => setActionReason(e.target.value)}
                    placeholder={
                      actionDialog.type === "cancel"
                        ? "Ví dụ: Thay đổi kế hoạch do thời tiết xấu..."
                        : "Ví dụ: Thiếu thông tin địa điểm / khung giờ..."
                    }
                    className="w-full rounded-md border border-input bg-card px-3 py-2 text-small text-foreground"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActionDialog(null)}
                  disabled={actionSubmitting}
                >
                  Đóng
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => void handleConfirmActionDialog()}
                  disabled={actionSubmitting}
                >
                  {actionSubmitting
                    ? "Đang xử lý..."
                    : actionDialog.type === "cancel"
                      ? "Xác nhận hủy"
                      : actionDialog.type === "reject"
                        ? "Xác nhận từ chối"
                        : "Xác nhận xóa"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-card p-1">
          <Button type="button" size="sm" variant={tab === "all" ? "default" : "ghost"} onClick={() => setTab("all")}>
            Tất cả
          </Button>
          <Button type="button" size="sm" variant={tab === "pending" ? "default" : "ghost"} onClick={() => setTab("pending")}>
            Chờ duyệt
          </Button>
          <Button type="button" size="sm" variant={tab === "archived" ? "default" : "ghost"} onClick={() => setTab("archived")}>
            <Archive />
            Kho lưu trữ
          </Button>
        </div>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên hoặc địa điểm..."
          className="w-full sm:w-72"
        />
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-small">
            <thead className="border-b border-border bg-muted/40 text-caption uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Hoạt động</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Ngày CTXH</th>
                <th className="px-4 py-3">Đăng ký</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    Đang tải danh sách hoạt động...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    Không có hoạt động nào.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <Link href={`/activities/${item.id}`} className="font-semibold text-foreground hover:underline">
                        {item.title}
                      </Link>
                      <p className="text-caption text-muted-foreground">
                        {item.organizerUnitName || item.facultyName || "Cấp Trường"} · {item.locationName}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={item.status === "PENDING" ? "warning" : item.status === "CANCELLED" || item.status === "REJECTED" ? "destructive" : "info"}>
                          {ACTIVITY_STATUS_LABELS[item.status] ?? item.status}
                        </Badge>
                        {item.isMandatory && <Badge variant="destructive">Bắt buộc</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium">{item.socialWorkDays.toFixed(1)}</td>
                    <td className="px-4 py-3">
                      {item.registeredCount} / {item.maxParticipants}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Button asChild size="sm" variant="outline" title="Quản lý danh sách đăng ký">
                          <Link href={`/admin/activities/${item.id}/registrations`}>
                            <ClipboardList />
                          </Link>
                        </Button>

                        {canManage && item.status !== "CANCELLED" && (
                          <Button type="button" size="sm" variant="outline" onClick={() => void openEditForm(item.id)} title="Chỉnh sửa">
                            <Edit3 />
                          </Button>
                        )}

                        {canCreate && (item.status === "DRAFT" || item.status === "REJECTED") && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => void runAction(() => activityService.submit(item.id), "Đã gửi duyệt hoạt động.")}
                            title="Gửi duyệt"
                          >
                            <Send />
                          </Button>
                        )}

                        {canApprove && item.status === "PENDING" && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => void runAction(() => activityService.approve(item.id), "Đã duyệt và công bố hoạt động.")}
                              title="Duyệt"
                            >
                              <CheckCircle2 />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => openActionDialog("reject", item)}
                              title="Từ chối"
                            >
                              <XCircle />
                            </Button>
                          </>
                        )}

                        {canManage && item.status !== "ENDED" && item.status !== "CANCELLED" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openActionDialog("cancel", item)}
                            title="Hủy hoạt động"
                          >
                            <Ban />
                          </Button>
                        )}

                        {canManage && (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={!canDeleteStatus(item.status)}
                            title={
                              item.status === "ENDED"
                                ? "Không được phép xóa hoạt động đã kết thúc"
                                : "Xóa hoạt động"
                            }
                            onClick={() => openActionDialog("delete", item)}
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
