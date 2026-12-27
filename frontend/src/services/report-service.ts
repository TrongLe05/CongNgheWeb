import { apiClient, ApiError, type PagedResult } from "@/lib/api-client"

export interface MonthlyActivityPoint {
  month: string
  activityCount: number
  participantCount: number
}

export interface DashboardReport {
  totalStudents: number
  totalActivities: number
  averageAttendanceRatePercent: number
  studentsMetTargetCount: number
  studentsBelowTargetCount: number
  monthlyActivities: MonthlyActivityPoint[]
}

export interface SocialWorkStudentRow {
  userId: string
  studentCode: string
  fullName: string
  className: string
  facultyName: string
  semesterDays: number
  cumulativeTotalDays: number
  targetDays: number
  isCompleted: boolean
  absentWarningCount: number
}

export interface SocialWorkQueryParams {
  facultyId?: string
  classId?: string
  semesterId?: string
  completionStatus?: "ALL" | "COMPLETED" | "INCOMPLETE"
  search?: string
  sortBy?: string
  sortOrder?: "asc" | "desc"
  page?: number
  pageSize?: number
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "")

function buildQuery(params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") {
      sp.set(k, String(v))
    }
  }
  const qs = sp.toString()
  return qs ? `?${qs}` : ""
}

export const reportService = {
  getDashboard(params?: { semesterId?: string; facultyId?: string }) {
    return apiClient.get<DashboardReport>(
      `/reports/dashboard${buildQuery({
        semesterId: params?.semesterId,
        facultyId: params?.facultyId,
      })}`,
    )
  },

  getSocialWorkReport(params: SocialWorkQueryParams = {}) {
    return apiClient.get<PagedResult<SocialWorkStudentRow>>(
      `/reports/social-work${buildQuery({
        facultyId: params.facultyId,
        classId: params.classId,
        semesterId: params.semesterId,
        completionStatus: params.completionStatus,
        search: params.search,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
      })}`,
    )
  },

  async downloadSocialWorkExport(params: {
    format: "xlsx" | "pdf"
    facultyId?: string
    classId?: string
    semesterId?: string
    completionStatus?: "ALL" | "COMPLETED" | "INCOMPLETE"
  }) {
    const qs = buildQuery({
      format: params.format,
      facultyId: params.facultyId,
      classId: params.classId,
      semesterId: params.semesterId,
      completionStatus: params.completionStatus,
    })

    const token =
      typeof window !== "undefined" ? window.localStorage.getItem("ctxh_access_token") : null

    const response = await fetch(`${API_BASE_URL}/reports/social-work/export${qs}`, {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })

    if (!response.ok) {
      let detail = `Xuất báo cáo thất bại (HTTP ${response.status})`
      try {
        const errJson = (await response.json()) as { detail?: string; title?: string }
        detail = errJson.detail || errJson.title || detail
      } catch {
        // Ignore parse error
      }
      throw new ApiError(response.status, { status: response.status, detail })
    }

    const blob = await response.blob()
    const disposition = response.headers.get("content-disposition") || ""
    const filenameMatch = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";\n]+)"?/i)
    const fallbackName = `bao-cao-ctxh.${params.format}`
    const fileName = filenameMatch ? decodeURIComponent(filenameMatch[1]) : fallbackName

    const blobUrl = window.URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = blobUrl
    anchor.download = fileName
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.URL.revokeObjectURL(blobUrl)
  },
}
