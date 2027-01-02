"use client"

import * as React from "react"
import {
  AlertCircle,
  CheckCircle2,
  FolderTree,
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
import { ConfirmDialog } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { DatePicker } from "@/components/ui/date-picker"
import { EmptyState } from "@/components/ui/empty-state"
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
import { Textarea } from "@/components/ui/textarea"

export type CatalogEntity = "faculties" | "cohorts" | "classes" | "semesters" | "categories"

const CATALOG_META: Record<
  CatalogEntity,
  { title: string; singular: string; description: string; emptyTitle: string }
> = {
  faculties: {
    title: "Danh mục Khoa",
    singular: "Khoa",
    description: "Quản lý danh sách Khoa trực thuộc Trường Đại học Đồng Tháp.",
    emptyTitle: "Chưa có dữ liệu Khoa",
  },
  cohorts: {
    title: "Danh mục Khóa học",
    singular: "Khóa học",
    description: "Quản lý các khóa tuyển sinh phục vụ phân loại sinh viên và ưu tiên đăng ký.",
    emptyTitle: "Chưa có dữ liệu Khóa học",
  },
  classes: {
    title: "Danh mục Lớp sinh viên",
    singular: "Lớp",
    description: "Quản lý danh sách lớp hành chính gắn theo Khoa và Khóa học.",
    emptyTitle: "Chưa có dữ liệu Lớp học",
  },
  semesters: {
    title: "Học kỳ & Năm học",
    singular: "Học kỳ / Năm học",
    description: "Cấu hình mốc thời gian từng học kỳ và thiết lập học kỳ hiện hành.",
    emptyTitle: "Chưa có dữ liệu Học kỳ",
  },
  categories: {
    title: "Loại hoạt động CTXH",
    singular: "Loại hoạt động",
    description: "Phân loại các nhóm chương trình Công tác xã hội toàn trường.",
    emptyTitle: "Chưa có dữ liệu Loại hoạt động",
  },
}

function parseIsoDateOnly(value: string): Date | undefined {
  if (!value) return undefined
  const [y, m, d] = value.split("-").map(Number)
  if (!y || !m || !d) return undefined
  return new Date(y, m - 1, d)
}

function formatIsoDateOnly(date: Date | undefined): string {
  if (!date) return ""
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export function CatalogManager({ entity }: { entity: CatalogEntity }) {
  const meta = CATALOG_META[entity]
  const { hasPermission } = useAuth()
  const canManage = hasPermission("catalogs.manage")

  const [search, setSearch] = React.useState("")
  const deferredSearch = React.useDeferredValue(search)
  const [page, setPage] = React.useState(1)
  const [totalCount, setTotalCount] = React.useState(0)
  const [loading, setLoading] = React.useState(true)

  // Lookups for Classes page
  const [allFaculties, setAllFaculties] = React.useState<Faculty[]>([])
  const [allCohorts, setAllCohorts] = React.useState<Cohort[]>([])
  const [filterFacultyId, setFilterFacultyId] = React.useState("")
  const [filterCohortId, setFilterCohortId] = React.useState("")

  // Entity rows
  const [faculties, setFaculties] = React.useState<Faculty[]>([])
  const [cohorts, setCohorts] = React.useState<Cohort[]>([])
  const [classes, setClasses] = React.useState<ClassRoom[]>([])
  const [semesters, setSemesters] = React.useState<Semester[]>([])
  const [categories, setCategories] = React.useState<ActivityCategory[]>([])

  // Sheet form state
  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  const [code, setCode] = React.useState("")
  const [name, setName] = React.useState("")
  const [isActive, setIsActive] = React.useState(true)
  const [admissionYear, setAdmissionYear] = React.useState(new Date().getFullYear())
  const [facultyId, setFacultyId] = React.useState("")
  const [cohortId, setCohortId] = React.useState("")
  const [academicYear, setAcademicYear] = React.useState("2026-2027")
  const [startDate, setStartDate] = React.useState("")
  const [endDate, setEndDate] = React.useState("")
  const [isCurrent, setIsCurrent] = React.useState(false)
  const [description, setDescription] = React.useState("")

  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; label: string } | null>(null)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null)
  const [refreshTick, setRefreshTick] = React.useState(0)

  React.useEffect(() => {
    if (!canManage || entity !== "classes") return
    let cancelled = false
    Promise.all([
      catalogService.getFaculties({ page: 1, pageSize: 100 }).catch(() => null),
      catalogService.getCohorts({ page: 1, pageSize: 100 }).catch(() => null),
    ]).then(([facRes, cohRes]) => {
      if (cancelled) return
      if (facRes) setAllFaculties(facRes.items)
      if (cohRes) setAllCohorts(cohRes.items)
    })
    return () => {
      cancelled = true
    }
  }, [canManage, entity])

  React.useEffect(() => {
    if (!canManage) return
    let cancelled = false
    const run = async () => {
      try {
        const q = { search: deferredSearch.trim(), page, pageSize: 20 }
        if (entity === "faculties") {
          const res = await catalogService.getFaculties(q)
          if (!cancelled) {
            setFaculties(res.items)
            setTotalCount(res.totalCount)
            setErrorMsg(null)
          }
        } else if (entity === "cohorts") {
          const res = await catalogService.getCohorts(q)
          if (!cancelled) {
            setCohorts(res.items)
            setTotalCount(res.totalCount)
            setErrorMsg(null)
          }
        } else if (entity === "classes") {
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
        } else if (entity === "semesters") {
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
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [canManage, entity, deferredSearch, page, filterFacultyId, filterCohortId, refreshTick])

  const reloadData = () => {
    setLoading(true)
    setRefreshTick((t) => t + 1)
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
    if (entity === "classes" && (!facultyId || !cohortId)) {
      setErrorMsg("Vui lòng chọn đầy đủ Khoa và Khóa học.")
      return
    }
    if (entity === "semesters" && (!startDate || !endDate)) {
      setErrorMsg("Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.")
      return
    }

    setSubmitting(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      if (entity === "faculties") {
        const payload = { code: code.trim(), name: name.trim(), isActive }
        if (editingId) await catalogService.updateFaculty(editingId, payload)
        else await catalogService.createFaculty(payload)
      } else if (entity === "cohorts") {
        const payload = { code: code.trim(), name: name.trim(), admissionYear: Number(admissionYear) }
        if (editingId) await catalogService.updateCohort(editingId, payload)
        else await catalogService.createCohort(payload)
      } else if (entity === "classes") {
        const payload = { code: code.trim(), name: name.trim(), facultyId, cohortId }
        if (editingId) await catalogService.updateClass(editingId, payload)
        else await catalogService.createClass(payload)
      } else if (entity === "semesters") {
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

      setSuccessMsg(editingId ? `Đã cập nhật ${meta.singular} thành công.` : `Đã thêm mới ${meta.singular} thành công.`)
      setSheetOpen(false)
      reloadData()
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Không thể lưu danh mục.")
    } finally {
      setSubmitting(false)
    }
  }

  const executeDelete = async () => {
    if (!deleteTarget) return
    const { id, label } = deleteTarget
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      if (entity === "faculties") await catalogService.deleteFaculty(id)
      else if (entity === "cohorts") await catalogService.deleteCohort(id)
      else if (entity === "classes") await catalogService.deleteClass(id)
      else if (entity === "semesters") await catalogService.deleteSemester(id)
      else await catalogService.deleteActivityCategory(id)
      setSuccessMsg(`Đã xóa "${label}".`)
      reloadData()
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
      reloadData()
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
  const isEmpty =
    (entity === "faculties" && faculties.length === 0) ||
    (entity === "cohorts" && cohorts.length === 0) ||
    (entity === "classes" && classes.length === 0) ||
    (entity === "semesters" && semesters.length === 0) ||
    (entity === "categories" && categories.length === 0)

  return (
    <div className="space-y-4">
      <PageHead
        leading={<FolderTree className="size-5 shrink-0 text-primary" />}
        title={meta.title}
        description={meta.description}
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus />
            Thêm {meta.singular}
          </Button>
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

      <Card>
        <CardHeader>
          <CardTitle>
            {meta.singular} ({totalCount})
          </CardTitle>
          <CardDescription>Tìm kiếm, lọc và quản lý bản ghi {meta.singular.toLowerCase()}.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="catalog-search"
                type="search"
                aria-label={`Tìm kiếm ${meta.singular.toLowerCase()}`}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder={`Tìm kiếm ${meta.singular.toLowerCase()}...`}
                className="pl-9"
              />
            </div>

            {entity === "classes" && (
              <>
                <div className="sm:w-56">
                  <Select
                    value={filterFacultyId || "__all__"}
                    onValueChange={(v) => {
                      setFilterFacultyId(v === "__all__" ? "" : v)
                      setPage(1)
                    }}
                  >
                    <SelectTrigger aria-label="Lọc theo Khoa" label="Khoa" active={Boolean(filterFacultyId)}>
                      <SelectValue placeholder="Tất cả Khoa" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">Tất cả Khoa</SelectItem>
                      {allFaculties.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.code} — {f.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:w-52">
                  <Select
                    value={filterCohortId || "__all__"}
                    onValueChange={(v) => {
                      setFilterCohortId(v === "__all__" ? "" : v)
                      setPage(1)
                    }}
                  >
                    <SelectTrigger aria-label="Lọc theo Khóa học" label="Khóa" active={Boolean(filterCohortId)}>
                      <SelectValue placeholder="Tất cả Khóa" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">Tất cả Khóa học</SelectItem>
                      {allCohorts.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.code} ({c.admissionYear})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>

          <div className="overflow-hidden rounded-lg border border-border">
            {loading ? (
              <div className="space-y-2.5 p-4">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : isEmpty ? (
              <EmptyState
                icon={<FolderTree />}
                title={meta.emptyTitle}
                description={`Nhấn "Thêm ${meta.singular}" ở góc trên bên phải để tạo bản ghi mới.`}
                action={
                  <Button type="button" size="sm" onClick={openCreate}>
                    <Plus />
                    Thêm {meta.singular}
                  </Button>
                }
              />
            ) : entity === "faculties" ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã Khoa</TableHead>
                    <TableHead>Tên Khoa</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {faculties.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="font-mono font-semibold">{f.code}</TableCell>
                      <TableCell>{f.name}</TableCell>
                      <TableCell>
                        <Badge variant={f.isActive ? "success" : "secondary"}>
                          {f.isActive ? "Hoạt động" : "Ngưng"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" aria-label={`Chỉnh sửa ${f.name}`} onClick={() => openEditFaculty(f)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Xóa ${f.name}`} onClick={() => setDeleteTarget({ id: f.id, label: f.name })}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : entity === "cohorts" ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã Khóa</TableHead>
                    <TableHead>Tên Khóa học</TableHead>
                    <TableHead>Năm tuyển sinh</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cohorts.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono font-semibold">{c.code}</TableCell>
                      <TableCell>{c.name}</TableCell>
                      <TableCell className="tabular-nums">{c.admissionYear}</TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" aria-label={`Chỉnh sửa ${c.name}`} onClick={() => openEditCohort(c)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Xóa ${c.name}`} onClick={() => setDeleteTarget({ id: c.id, label: c.name })}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : entity === "classes" ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã Lớp</TableHead>
                    <TableHead>Tên Lớp</TableHead>
                    <TableHead>Khoa</TableHead>
                    <TableHead>Khóa</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {classes.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono font-semibold">{c.code}</TableCell>
                      <TableCell>{c.name}</TableCell>
                      <TableCell>{c.facultyName}</TableCell>
                      <TableCell>{c.cohortCode}</TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" aria-label={`Chỉnh sửa ${c.name}`} onClick={() => openEditClass(c)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Xóa ${c.name}`} onClick={() => setDeleteTarget({ id: c.id, label: c.name })}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : entity === "semesters" ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Học kỳ</TableHead>
                    <TableHead>Năm học</TableHead>
                    <TableHead>Thời gian</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {semesters.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-semibold">{s.name}</TableCell>
                      <TableCell>{s.academicYear}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {s.startDate} → {s.endDate}
                      </TableCell>
                      <TableCell>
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
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" aria-label={`Chỉnh sửa ${s.name}`} onClick={() => openEditSemester(s)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Xóa ${s.name}`} onClick={() => setDeleteTarget({ id: s.id, label: s.name })}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tên loại hoạt động</TableHead>
                    <TableHead>Mô tả</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categories.map((cat) => (
                    <TableRow key={cat.id}>
                      <TableCell className="font-semibold">{cat.name}</TableCell>
                      <TableCell className="text-muted-foreground">{cat.description || "—"}</TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          <Button variant="ghost" size="icon-sm" aria-label={`Chỉnh sửa ${cat.name}`} onClick={() => openEditCategory(cat)}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Xóa ${cat.name}`} onClick={() => setDeleteTarget({ id: cat.id, label: cat.name })}>
                            <Trash2 className="size-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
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

      {/* Create / Edit Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>
              {editingId ? "Cập nhật" : "Thêm mới"} {meta.singular}
            </SheetTitle>
            <SheetDescription>Điền đầy đủ thông tin bắt buộc rồi bấm Lưu.</SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4 px-4">
            {(entity === "faculties" || entity === "cohorts" || entity === "classes") && (
              <div className="space-y-1.5">
                <Label htmlFor="cat-code" required>
                  Mã
                </Label>
                <Input
                  id="cat-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={entity === "faculties" ? "VD: CNTT" : entity === "cohorts" ? "VD: K23" : "VD: DHCNTT23A"}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cat-name" required>
                Tên
              </Label>
              <Input
                id="cat-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nhập tên..."
              />
            </div>

            {entity === "faculties" && (
              <label className="flex cursor-pointer items-center gap-2 text-small">
                <Checkbox checked={isActive} onCheckedChange={(v) => setIsActive(Boolean(v))} />
                <span>Đang hoạt động</span>
              </label>
            )}

            {entity === "cohorts" && (
              <div className="space-y-1.5">
                <Label htmlFor="cat-year" required>
                  Năm tuyển sinh
                </Label>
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

            {entity === "classes" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="cat-faculty" required>
                    Khoa
                  </Label>
                  <Select value={facultyId || "__none__"} onValueChange={(v) => setFacultyId(v === "__none__" ? "" : v)}>
                    <SelectTrigger id="cat-faculty" aria-label="Khoa">
                      <SelectValue placeholder="-- Chọn Khoa --" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">-- Chọn Khoa --</SelectItem>
                      {allFaculties.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.code} — {f.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cat-cohort" required>
                    Khóa học
                  </Label>
                  <Select value={cohortId || "__none__"} onValueChange={(v) => setCohortId(v === "__none__" ? "" : v)}>
                    <SelectTrigger id="cat-cohort" aria-label="Khóa học">
                      <SelectValue placeholder="-- Chọn Khóa học --" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">-- Chọn Khóa học --</SelectItem>
                      {allCohorts.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.code} — {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {entity === "semesters" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="sem-year" required>
                    Năm học
                  </Label>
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
                    <Label htmlFor="sem-start" required>Ngày bắt đầu</Label>
                    <DatePicker
                      id="sem-start"
                      aria-label="Ngày bắt đầu"
                      placeholder="Chọn ngày bắt đầu"
                      value={parseIsoDateOnly(startDate)}
                      onChange={(d) => setStartDate(formatIsoDateOnly(d))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="sem-end" required>Ngày kết thúc</Label>
                    <DatePicker
                      id="sem-end"
                      aria-label="Ngày kết thúc"
                      placeholder="Chọn ngày kết thúc"
                      value={parseIsoDateOnly(endDate)}
                      onChange={(d) => setEndDate(formatIsoDateOnly(d))}
                    />
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-small">
                  <Checkbox checked={isCurrent} onCheckedChange={(v) => setIsCurrent(Boolean(v))} />
                  <span>Đặt làm học kỳ hiện tại</span>
                </label>
              </>
            )}

            {entity === "categories" && (
              <div className="space-y-1.5">
                <Label htmlFor="cat-desc">Mô tả</Label>
                <Textarea
                  id="cat-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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

      {/* DTHU Kit ConfirmDialog (AlertDialog) for deletion */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={`Xác nhận xóa ${meta.singular}?`}
        description={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa "${deleteTarget.label}"? Hành động này không thể hoàn tác.`
            : undefined
        }
        confirmLabel="Xóa"
        variant="destructive"
        onConfirm={executeDelete}
      />
    </div>
  )
}
