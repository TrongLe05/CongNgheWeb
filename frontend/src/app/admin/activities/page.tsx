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
  Upload,
  XCircle,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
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
  type Faculty,
  type Semester,
} from "@/services/catalog-service"
import { MapPicker } from "@/components/maps/map-picker"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHead } from "@/components/ui/page-chrome"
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
  const [semesters, setSemesters] = React.useState<Semester[]>([])
  const [categories, setCategories] = React.useState<ActivityCategory[]>([])

  const [formOpen, setFormOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [form, setForm] = React.useState<ActivityFormState>(() => createEmptyForm())
  const [submitting, setSubmitting] = React.useState(false)
  const [uploadingCover, setUploadingCover] = React.useState(false)

  React.useEffect(() => {
    Promise.all([
      catalogService.getFaculties({ page: 1, pageSize: 100 }).catch(() => null),
      catalogService.getSemesters({ page: 1, pageSize: 100 }).catch(() => null),
      catalogService.getActivityCategories({ page: 1, pageSize: 100 }).catch(() => null),
    ]).then(([fRes, sRes, cRes]) => {
      if (fRes) setFaculties(fRes.items)
      if (sRes) setSemesters(sRes.items)
      if (cRes) setCategories(cRes.items)
    })
  }, [])

  const [reloadTick, setReloadTick] = React.useState(0)
  const triggerReload = React.useCallback(() => setReloadTick((t) => t + 1), [])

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
    setFormOpen(true)
    setError(null)
    setNotice(null)
  }

  const openEditForm = async (id: string) => {
    setError(null)
    setNotice(null)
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

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingCover(true)
    setError(null)
    try {
      const targetId = editingId || (typeof crypto !== "undefined" ? crypto.randomUUID() : "00000000-0000-0000-0000-000000000001")
      const uploaded = await activityService.uploadCover(file, targetId)
      setForm((prev) => ({ ...prev, coverImageUrl: uploaded.publicUrl || uploaded.path }))
      setNotice("Đã tải ảnh bìa lên thành công.")
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Tải ảnh bìa thất bại.")
    } finally {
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
      title: form.title.trim(),
      description: form.description.trim() || null,
      coverImageUrl: form.coverImageUrl.trim() || null,
      facultyId: form.facultyId || null,
      organizerUnitName: form.organizerUnitName.trim() || null,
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
    setError(null)
    setNotice(null)

    if (!form.title.trim()) {
      setError("Vui lòng nhập tên hoạt động.")
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    if (!form.semesterId) {
      setError("Vui lòng chọn học kỳ cho hoạt động.")
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    if (!form.categoryId) {
      setError("Vui lòng chọn loại hoạt động.")
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    if (!form.locationName.trim()) {
      setError("Vui lòng nhập tên địa điểm tổ chức.")
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    const startMs = new Date(form.startTime).getTime()
    const endMs = new Date(form.endTime).getTime()
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      setError("Thời gian kết thúc phải lớn hơn thời gian bắt đầu.")
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    if (!Number.isFinite(Number(form.maxParticipants)) || Number(form.maxParticipants) <= 0) {
      setError("Số lượng tham gia tối đa phải lớn hơn 0.")
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    if (!Number.isFinite(Number(form.socialWorkDays)) || Number(form.socialWorkDays) <= 0) {
      setError("Số ngày CTXH quy đổi phải lớn hơn 0.")
      window.scrollTo({ top: 0, behavior: "smooth" })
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
      setError(err instanceof ApiError ? err.message : "Lưu hoạt động thất bại.")
    } finally {
      setSubmitting(false)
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
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? "Chỉnh sửa hoạt động CTXH" : "Tạo hoạt động CTXH mới"}</CardTitle>
            <CardDescription>
              Điền đầy đủ thời gian, tọa độ địa điểm, đối tượng áp dụng và quy tắc Whitelist (nếu có).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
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

              <div className="space-y-1.5">
                <Label htmlFor="act-open">Mở đăng ký</Label>
                <Input
                  id="act-open"
                  type="datetime-local"
                  value={form.registrationOpenAt}
                  onChange={(e) => setForm((p) => ({ ...p, registrationOpenAt: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-close">Đóng đăng ký</Label>
                <Input
                  id="act-close"
                  type="datetime-local"
                  value={form.registrationCloseAt}
                  onChange={(e) => setForm((p) => ({ ...p, registrationCloseAt: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-start">Bắt đầu diễn ra *</Label>
                <Input
                  id="act-start"
                  type="datetime-local"
                  value={form.startTime}
                  onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="act-end">Kết thúc diễn ra *</Label>
                <Input
                  id="act-end"
                  type="datetime-local"
                  value={form.endTime}
                  onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
                />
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
                <Label htmlFor="act-cover">Ảnh bìa (tải lên thư mục covers/ hoặc nhập URL)</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    id="act-cover"
                    value={form.coverImageUrl}
                    onChange={(e) => setForm((p) => ({ ...p, coverImageUrl: e.target.value }))}
                    placeholder="covers/..."
                    className="flex-1 min-w-[200px]"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-card px-3 py-2 text-small font-medium hover:bg-muted">
                    <Upload className="size-4" />
                    {uploadingCover ? "Đang tải..." : "Tải ảnh bìa"}
                    <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} disabled={uploadingCover} />
                  </label>
                </div>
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

              {form.targetScopeType !== "SCHOOL" && (
                <div className="space-y-1.5">
                  <Label htmlFor="act-scope-values">Giá trị (ngăn cách bằng dấu phẩy)</Label>
                  <Input
                    id="act-scope-values"
                    value={form.targetScopeValues}
                    onChange={(e) => setForm((p) => ({ ...p, targetScopeValues: e.target.value }))}
                    placeholder="Ví dụ: K23, K24 hoặc UUID Khoa"
                  />
                </div>
              )}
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

              {form.whitelists.map((rule, index) => (
                <div key={index} className="grid grid-cols-1 gap-2 rounded-md border border-border p-3 md:grid-cols-6">
                  <select
                    value={rule.ruleType}
                    onChange={(e) =>
                      setForm((p) => {
                        const next = [...p.whitelists]
                        next[index] = { ...next[index], ruleType: e.target.value as ActivityWhitelistRule["ruleType"] }
                        return { ...p, whitelists: next }
                      })
                    }
                    className="h-9 rounded-md border border-input bg-card px-2 text-small"
                  >
                    <option value="COHORT">COHORT</option>
                    <option value="FACULTY">FACULTY</option>
                    <option value="ROLE">ROLE</option>
                    <option value="USER">USER</option>
                  </select>
                  <Input
                    value={rule.targetValue}
                    placeholder="Giá trị (vd: K23)"
                    onChange={(e) =>
                      setForm((p) => {
                        const next = [...p.whitelists]
                        next[index] = { ...next[index], targetValue: e.target.value }
                        return { ...p, whitelists: next }
                      })
                    }
                  />
                  <Input
                    type="datetime-local"
                    value={rule.earlyAccessStartAt ?? ""}
                    onChange={(e) =>
                      setForm((p) => {
                        const next = [...p.whitelists]
                        next[index] = { ...next[index], earlyAccessStartAt: e.target.value }
                        return { ...p, whitelists: next }
                      })
                    }
                  />
                  <label className="flex items-center gap-1.5 text-caption">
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
                  <Input
                    type="number"
                    min={1}
                    disabled={!rule.isSeparateQuota}
                    value={rule.separateQuotaLimit ?? ""}
                    placeholder="Giới hạn suất"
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
              ))}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={submitting}>
                Đóng
              </Button>
              {!editingId && (
                <Button type="button" variant="secondary" onClick={() => void handleSave(true)} disabled={submitting}>
                  Lưu Nháp
                </Button>
              )}
              <Button type="button" onClick={() => void handleSave(false)} disabled={submitting}>
                {editingId ? "Lưu thay đổi" : "Đăng / Gửi duyệt"}
              </Button>
            </div>
          </CardContent>
        </Card>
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
                              onClick={() => {
                                const reason = window.prompt("Nhập lý do từ chối hoạt động:")
                                if (reason?.trim()) {
                                  void runAction(() => activityService.reject(item.id, reason.trim()), "Đã từ chối hoạt động.")
                                }
                              }}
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
                            onClick={() => {
                              const reason = window.prompt("Nhập lý do hủy hoạt động (sẽ hủy tất cả đăng ký liên quan):")
                              if (reason?.trim()) {
                                void runAction(() => activityService.cancel(item.id, reason.trim()), "Đã hủy hoạt động.")
                              }
                            }}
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
                            onClick={() => {
                              if (window.confirm(`Xác nhận xóa hoạt động "${item.title}"?`)) {
                                void runAction(() => activityService.delete(item.id), "Đã xóa hoạt động.")
                              }
                            }}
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
