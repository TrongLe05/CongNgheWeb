"use client"

import * as React from "react"
import {
  AlertCircle,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { ApiError } from "@/lib/api-client"
import {
  catalogService,
  type ActivityCategory,
  type ClassRoom,
  type Cohort,
  type Faculty,
  type Semester,
} from "@/services/catalog-service"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHead } from "@/components/ui/page-chrome"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

type CatalogTab = "faculties" | "cohorts" | "classes" | "semesters" | "categories"

const TABS: { id: CatalogTab; label: string }[] = [
  { id: "faculties", label: "Khoa" },
  { id: "cohorts", label: "Khóa học" },
  { id: "classes", label: "Lớp" },
  { id: "semesters", label: "Học kỳ / Năm học" },
  { id: "categories", label: "Loại hoạt động" },
]

export default function AdminCatalogsPage() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission("catalogs.manage")

  const [activeTab, setActiveTab] = React.useState<CatalogTab>("faculties")
  const [search, setSearch] = React.useState("")
  const [page, setPage] = React.useState(1)
  const [totalCount, setTotalCount] = React.useState(0)
  const [loading, setLoading] = React.useState(false)

  // Filter options for Classes tab
  const [allFaculties, setAllFaculties] = React.useState<Faculty[]>([])
  const [allCohorts, setAllCohorts] = React.useState<Cohort[]>([])
  const [filterFacultyId, setFilterFacultyId] = React.useState("")
  const [filterCohortId, setFilterCohortId] = React.useState("")

  // Tab data
  const [faculties, setFaculties] = React.useState<Faculty[]>([])
  const [cohorts, setCohorts] = React.useState<Cohort[]>([])
  const [classes, setClasses] = React.useState<ClassRoom[]>([])
  const [semesters, setSemesters] = React.useState<Semester[]>([])
  const [categories, setCategories] = React.useState<ActivityCategory[]>([])

  // Modal / Sheet state
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  // Shared form fields
  const [code, setCode] = React.useState("")
  const [name, setName] = React.useState("")
  const [isActive, setIsActive] = React.useState(true)
  const [admissionYear, setAdmissionYear] = React.useState(new Date().getFullYear())
  const [facultyId, setFacultyId] = React.useState("")
  const [cohortId, setCohortId] = React.useState("")
  const [academicYear, setAcademicYear] = React.useState("")
  const [startDate, setStartDate] = React.useState("")
  const [endDate, setEndDate] = React.useState("")
  const [isCurrent, setIsCurrent] = React.useState(false)
  const [description, setDescription] = React.useState("")

  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null)

  const [refreshTick, setRefreshTick] = React.useState(0)
  const [lookupTick, setLookupTick] = React.useState(0)

  React.useEffect(() => {
    if (!canManage) return
    let cancelled = false
    const run = async () => {
      try {
        const [facRes, cohRes] = await Promise.all([
          catalogService.getFaculties({ page: 1, pageSize: 100 }),
          catalogService.getCohorts({ page: 1, pageSize: 100 }),
        ])
        if (!cancelled) {
          setAllFaculties(facRes.items)
          setAllCohorts(cohRes.items)
        }
      } catch {
        // Ignore lookup refresh failure; main table handles error display
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [canManage, lookupTick])

  React.useEffect(() => {
    if (!canManage) return
    let cancelled = false
    const run = async () => {
      try {
        const q = { search: search.trim(), page, pageSize: 20 }
        if (activeTab === "faculties") {
          const res = await catalogService.getFaculties(q)
          if (!cancelled) {
            setFaculties(res.items)
            setTotalCount(res.totalCount)
            setErrorMsg(null)
          }
        } else if (activeTab === "cohorts") {
          const res = await catalogService.getCohorts(q)
          if (!cancelled) {
            setCohorts(res.items)
            setTotalCount(res.totalCount)
            setErrorMsg(null)
          }
        } else if (activeTab === "classes") {
          const res = await catalogService.getClasses({
            ...q,
            facultyId: filterFacultyId || undefined,
            cohortId: filterCohortId || undefined,
          })
          if (!cancelled) {
            setClasses(res.items)
            setTotalCount(res.totalCount)
            setErrorMsg(null)
          }
        } else if (activeTab === "semesters") {
          const res = await catalogService.getSemesters(q)
          if (!cancelled) {
            setSemesters(res.items)
            setTotalCount(res.totalCount)
            setErrorMsg(null)
          }
        } else {
          const res = await catalogService.getActivityCategories(q)
          if (!cancelled) {
            setCategories(res.items)
            setTotalCount(res.totalCount)
            setErrorMsg(null)
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof ApiError ? err.message : "Không thể tải dữ liệu danh mục.")
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [canManage, activeTab, search, page, filterFacultyId, filterCohortId, refreshTick])

  const loadTabData = () => {
    setLoading(true)
    setRefreshTick((t) => t + 1)
  }

  const loadLookupOptions = () => {
    setLookupTick((t) => t + 1)
  }

  const switchTab = (tab: CatalogTab) => {
    setActiveTab(tab)
    setSearch("")
    setPage(1)
    setErrorMsg(null)
    setSuccessMsg(null)
  }

  const openCreate = () => {
    setEditingId(null)
    setCode("")
    setName("")
    setIsActive(true)
    setAdmissionYear(new Date().getFullYear())
    setFacultyId(allFaculties[0]?.id ?? "")
    setCohortId(allCohorts[0]?.id ?? "")
    setAcademicYear("2026-2027")
    setStartDate("")
    setEndDate("")
    setIsCurrent(false)
    setDescription("")
    setErrorMsg(null)
    setSheetOpen(true)
  }

  const openEditFaculty = (f: Faculty) => {
    setEditingId(f.id)
    setCode(f.code)
    setName(f.name)
    setIsActive(f.isActive)
    setSheetOpen(true)
  }

  const openEditCohort = (c: Cohort) => {
    setEditingId(c.id)
    setCode(c.code)
    setName(c.name)
    setAdmissionYear(c.admissionYear)
    setSheetOpen(true)
  }

  const openEditClass = (c: ClassRoom) => {
    setEditingId(c.id)
    setCode(c.code)
    setName(c.name)
    setFacultyId(c.facultyId)
    setCohortId(c.cohortId)
    setSheetOpen(true)
  }

  const openEditSemester = (s: Semester) => {
    setEditingId(s.id)
    setName(s.name)
    setAcademicYear(s.academicYear)
    setStartDate(s.startDate)
    setEndDate(s.endDate)
    setIsCurrent(s.isCurrent)
    setSheetOpen(true)
  }

  const openEditCategory = (cat: ActivityCategory) => {
    setEditingId(cat.id)
    setName(cat.name)
    setDescription(cat.description ?? "")
    setSheetOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      if (activeTab === "faculties") {
        const payload = { code: code.trim(), name: name.trim(), isActive }
        if (editingId) await catalogService.updateFaculty(editingId, payload)
        else await catalogService.createFaculty(payload)
        void loadLookupOptions()
      } else if (activeTab === "cohorts") {
        const payload = { code: code.trim(), name: name.trim(), admissionYear: Number(admissionYear) }
        if (editingId) await catalogService.updateCohort(editingId, payload)
        else await catalogService.createCohort(payload)
        void loadLookupOptions()
      } else if (activeTab === "classes") {
        const payload = { code: code.trim(), name: name.trim(), facultyId, cohortId }
        if (editingId) await catalogService.updateClass(editingId, payload)
        else await catalogService.createClass(payload)
      } else if (activeTab === "semesters") {
        const payload = {
          name: name.trim(),
          academicYear: academicYear.trim(),
          startDate,
          endDate,
          isCurrent,
        }
        if (editingId) await catalogService.updateSemester(editingId, payload)
        else await catalogService.createSemester(payload)
      } else {
        const payload = { name: name.trim(), description: description.trim() || null }
        if (editingId) await catalogService.updateActivityCategory(editingId, payload)
        else await catalogService.createActivityCategory(payload)
      }

      setSuccessMsg(editingId ? "Đã cập nhật danh mục thành công." : "Đã thêm mới danh mục thành công.")
      setSheetOpen(false)
      void loadTabData()
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Không thể lưu danh mục.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id: string, label: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa "${label}"?`)) return
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      if (activeTab === "faculties") {
        await catalogService.deleteFaculty(id)
        void loadLookupOptions()
      } else if (activeTab === "cohorts") {
        await catalogService.deleteCohort(id)
        void loadLookupOptions()
      } else if (activeTab === "classes") {
        await catalogService.deleteClass(id)
      } else if (activeTab === "semesters") {
        await catalogService.deleteSemester(id)
      } else {
        await catalogService.deleteActivityCategory(id)
      }
      setSuccessMsg(`Đã xóa "${label}".`)
      void loadTabData()
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Không thể xóa mục này.")
    }
  }

  const handleSetCurrentSemester = async (sem: Semester) => {
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      await catalogService.updateSemester(sem.id, {
        name: sem.name,
        academicYear: sem.academicYear,
        startDate: sem.startDate,
        endDate: sem.endDate,
        isCurrent: true,
      })
      setSuccessMsg(`Đã đặt "${sem.name}" làm học kỳ hiện tại.`)
      void loadTabData()
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Không thể đặt học kỳ hiện tại.")
    }
  }

  if (!canManage) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>Không đủ quyền truy cập</AlertTitle>
        <AlertDescription>Bạn cần quyền catalogs.manage để quản lý danh mục hệ thống.</AlertDescription>
      </Alert>
    )
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / 20))

  return (
    <div className="space-y-4">
      <PageHead
        title="Quản lý Danh mục Hệ thống"
        description="Cấu hình Khoa, Khóa học, Lớp, Học kỳ / Năm học và Loại hoạt động CTXH."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus />
            Thêm mới
          </Button>
        }
      />

      {/* Flat Tabs Bar (No Gradient, Responsive) */}
      <div className="flex flex-wrap gap-1.5 border-b border-border pb-2">
        {TABS.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            size="sm"
            variant={activeTab === tab.id ? "default" : "outline"}
            onClick={() => switchTab(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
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

      <Card>
        <CardHeader>
          <CardTitle>{TABS.find((t) => t.id === activeTab)?.label} ({totalCount})</CardTitle>
          <CardDescription>Tìm kiếm, lọc và quản lý bản ghi danh mục.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Tìm kiếm..."
                className="pl-9"
              />
            </div>

            {activeTab === "classes" && (
              <>
                <select
                  aria-label="Lọc theo Khoa"
                  value={filterFacultyId}
                  onChange={(e) => {
                    setFilterFacultyId(e.target.value)
                    setPage(1)
                  }}
                  className="h-9 rounded-md border border-input bg-card px-3 text-control text-foreground"
                >
                  <option value="">Tất cả Khoa</option>
                  {allFaculties.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.code} — {f.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Lọc theo Khóa học"
                  value={filterCohortId}
                  onChange={(e) => {
                    setFilterCohortId(e.target.value)
                    setPage(1)
                  }}
                  className="h-9 rounded-md border border-input bg-card px-3 text-control text-foreground"
                >
                  <option value="">Tất cả Khóa học</option>
                  {allCohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} ({c.admissionYear})
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          <div className="overflow-x-auto rounded-md border border-border">
            {loading ? (
              <p className="p-6 text-center text-small text-muted-foreground">Đang tải dữ liệu...</p>
            ) : activeTab === "faculties" ? (
              <table className="w-full text-left text-small">
                <thead className="border-b border-border bg-muted/40 text-caption font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Mã Khoa</th>
                    <th className="px-4 py-2.5">Tên Khoa</th>
                    <th className="px-4 py-2.5">Trạng thái</th>
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {faculties.map((f) => (
                    <tr key={f.id} className="hover:bg-muted/20">
                      <td className="px-4 py-2.5 font-medium">{f.code}</td>
                      <td className="px-4 py-2.5">{f.name}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant={f.isActive ? "success" : "secondary"}>
                          {f.isActive ? "Hoạt động" : "Ngưng"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" aria-label={`Chỉnh sửa ${f.name}`} onClick={() => openEditFaculty(f)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Xóa ${f.name}`} onClick={() => void handleDelete(f.id, f.name)}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {faculties.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-muted-foreground">
                        Không có dữ liệu khoa.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : activeTab === "cohorts" ? (
              <table className="w-full text-left text-small">
                <thead className="border-b border-border bg-muted/40 text-caption font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Mã Khóa</th>
                    <th className="px-4 py-2.5">Tên Khóa học</th>
                    <th className="px-4 py-2.5">Năm tuyển sinh</th>
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {cohorts.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/20">
                      <td className="px-4 py-2.5 font-medium">{c.code}</td>
                      <td className="px-4 py-2.5">{c.name}</td>
                      <td className="px-4 py-2.5">{c.admissionYear}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" aria-label={`Chỉnh sửa ${c.name}`} onClick={() => openEditCohort(c)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Xóa ${c.name}`} onClick={() => void handleDelete(c.id, c.name)}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {cohorts.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-muted-foreground">
                        Không có dữ liệu khóa học.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : activeTab === "classes" ? (
              <table className="w-full text-left text-small">
                <thead className="border-b border-border bg-muted/40 text-caption font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Mã Lớp</th>
                    <th className="px-4 py-2.5">Tên Lớp</th>
                    <th className="px-4 py-2.5">Khoa</th>
                    <th className="px-4 py-2.5">Khóa</th>
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {classes.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/20">
                      <td className="px-4 py-2.5 font-medium">{c.code}</td>
                      <td className="px-4 py-2.5">{c.name}</td>
                      <td className="px-4 py-2.5">{c.facultyName}</td>
                      <td className="px-4 py-2.5">{c.cohortCode}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" aria-label={`Chỉnh sửa ${c.name}`} onClick={() => openEditClass(c)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Xóa ${c.name}`} onClick={() => void handleDelete(c.id, c.name)}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {classes.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-muted-foreground">
                        Không có dữ liệu lớp học.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : activeTab === "semesters" ? (
              <table className="w-full text-left text-small">
                <thead className="border-b border-border bg-muted/40 text-caption font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Học kỳ</th>
                    <th className="px-4 py-2.5">Năm học</th>
                    <th className="px-4 py-2.5">Thời gian</th>
                    <th className="px-4 py-2.5">Trạng thái</th>
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {semesters.map((s) => (
                    <tr key={s.id} className="hover:bg-muted/20">
                      <td className="px-4 py-2.5 font-medium">{s.name}</td>
                      <td className="px-4 py-2.5">{s.academicYear}</td>
                      <td className="px-4 py-2.5">
                        {s.startDate} → {s.endDate}
                      </td>
                      <td className="px-4 py-2.5">
                        {s.isCurrent ? (
                          <Badge variant="success">Học kỳ hiện tại</Badge>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleSetCurrentSemester(s)}
                          >
                            <Star className="size-3.5" />
                            Đặt hiện tại
                          </Button>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" aria-label={`Chỉnh sửa ${s.name}`} onClick={() => openEditSemester(s)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Xóa ${s.name}`} onClick={() => void handleDelete(s.id, s.name)}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {semesters.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-muted-foreground">
                        Không có dữ liệu học kỳ.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-small">
                <thead className="border-b border-border bg-muted/40 text-caption font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Tên loại hoạt động</th>
                    <th className="px-4 py-2.5">Mô tả</th>
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {categories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-muted/20">
                      <td className="px-4 py-2.5 font-medium">{cat.name}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{cat.description || "—"}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" aria-label={`Chỉnh sửa ${cat.name}`} onClick={() => openEditCategory(cat)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Xóa ${cat.name}`} onClick={() => void handleDelete(cat.id, cat.name)}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {categories.length === 0 && (
                    <tr>
                      <td colSpan={3} className="p-6 text-center text-muted-foreground">
                        Không có dữ liệu loại hoạt động.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between text-caption text-muted-foreground">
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

      {/* Create / Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>
              {editingId ? "Cập nhật" : "Thêm mới"} {TABS.find((t) => t.id === activeTab)?.label}
            </SheetTitle>
            <SheetDescription>Điền đầy đủ thông tin bắt buộc rồi bấm Lưu.</SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4 px-4">
            {(activeTab === "faculties" || activeTab === "cohorts" || activeTab === "classes") && (
              <div className="space-y-1.5">
                <Label htmlFor="cat-code">Mã</Label>
                <Input
                  id="cat-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={activeTab === "faculties" ? "VD: Cnkt" : activeTab === "cohorts" ? "VD: K23" : "VD: DHCNTT23A"}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Tên</Label>
              <Input
                id="cat-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nhập tên..."
              />
            </div>

            {activeTab === "faculties" && (
              <label className="flex items-center gap-2 text-small">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="size-4 accent-primary"
                />
                <span>Đang hoạt động</span>
              </label>
            )}

            {activeTab === "cohorts" && (
              <div className="space-y-1.5">
                <Label htmlFor="cat-year">Năm tuyển sinh</Label>
                <Input
                  id="cat-year"
                  type="number"
                  required
                  min={1950}
                  max={2100}
                  value={admissionYear}
                  onChange={(e) => setAdmissionYear(Number(e.target.value))}
                />
              </div>
            )}

            {activeTab === "classes" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="cat-faculty">Khoa</Label>
                  <select
                    id="cat-faculty"
                    required
                    value={facultyId}
                    onChange={(e) => setFacultyId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-control text-foreground"
                  >
                    <option value="">-- Chọn Khoa --</option>
                    {allFaculties.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cat-cohort">Khóa học</Label>
                  <select
                    id="cat-cohort"
                    required
                    value={cohortId}
                    onChange={(e) => setCohortId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-control text-foreground"
                  >
                    <option value="">-- Chọn Khóa học --</option>
                    {allCohorts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {activeTab === "semesters" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="sem-year">Năm học</Label>
                  <Input
                    id="sem-year"
                    required
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="VD: 2026-2027"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="sem-start">Ngày bắt đầu</Label>
                    <Input
                      id="sem-start"
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sem-end">Ngày kết thúc</Label>
                    <Input
                      id="sem-end"
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-small">
                  <input
                    type="checkbox"
                    checked={isCurrent}
                    onChange={(e) => setIsCurrent(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  <span>Đặt làm học kỳ hiện tại</span>
                </label>
              </>
            )}

            {activeTab === "categories" && (
              <div className="space-y-1.5">
                <Label htmlFor="cat-desc">Mô tả</Label>
                <textarea
                  id="cat-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-control text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Mô tả ngắn..."
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setSheetOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Đang lưu..." : "Lưu"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}
