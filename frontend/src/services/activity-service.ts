import { apiClient, type PagedResult } from "@/lib/api-client"

export type ActivityStatus =
  | "DRAFT"
  | "PENDING"
  | "REJECTED"
  | "UPCOMING"
  | "REGISTRATION_OPEN"
  | "REGISTRATION_CLOSED"
  | "IN_PROGRESS"
  | "ENDED"
  | "CANCELLED"

export interface ActivityWhitelistRule {
  id?: string
  ruleType: "COHORT" | "FACULTY" | "ROLE" | "USER"
  targetValue: string
  earlyAccessStartAt: string | null
  isSeparateQuota: boolean
  separateQuotaLimit: number | null
}

export interface ActivityTargetScope {
  type: "SCHOOL" | "FACULTY" | "COHORT" | "CLASS"
  facultyIds?: string[]
  cohortCodes?: string[]
  classCodes?: string[]
}

export interface ActivitySummary {
  id: string
  title: string
  description: string | null
  coverImageUrl: string | null
  facultyId: string | null
  facultyName: string | null
  organizerUnitName: string | null
  semesterId: string
  semesterName: string | null
  categoryId: string
  categoryName: string | null
  locationName: string
  latitude: number
  longitude: number
  geofenceRadiusMeters: number
  startTime: string
  endTime: string
  registrationOpenAt: string | null
  registrationCloseAt: string | null
  maxParticipants: number
  registeredCount: number
  waitlistedCount: number
  socialWorkDays: number
  isMandatory: boolean
  status: ActivityStatus
  isArchived: boolean
  archivedAt: string | null
  createdBy: string
  createdAt: string
}

export interface ActivityDetail extends ActivitySummary {
  targetScope: ActivityTargetScope | null
  rejectionReason: string | null
  cancellationReason: string | null
  approvedBy: string | null
  approvedAt: string | null
  whitelists: ActivityWhitelistRule[]
}

export interface ActivityQueryParams {
  search?: string
  status?: string
  facultyId?: string
  semesterId?: string
  isMandatory?: boolean
  sortBy?: string
  sortOrder?: "asc" | "desc"
  page?: number
  pageSize?: number
}

export interface CreateActivityPayload {
  title: string
  description: string | null
  coverImageUrl: string | null
  facultyId: string | null
  organizerUnitName: string | null
  semesterId: string
  categoryId: string
  locationName: string
  latitude: number
  longitude: number
  geofenceRadiusMeters: number
  startTime: string
  endTime: string
  registrationOpenAt: string | null
  registrationCloseAt: string | null
  maxParticipants: number
  socialWorkDays: number
  isMandatory: boolean
  isDraft: boolean
  targetScope: ActivityTargetScope | null
  whitelists: Omit<ActivityWhitelistRule, "id">[]
}

export type UpdateActivityPayload = Omit<CreateActivityPayload, "isDraft">

export interface FileUploadResult {
  bucket?: string
  objectPath?: string
  path?: string
  publicUrl?: string | null
  contentType?: string
  sizeBytes?: number
}

function buildQuery(params: Record<string, string | number | boolean | undefined>) {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") {
      sp.set(k, String(v))
    }
  }
  const qs = sp.toString()
  return qs ? `?${qs}` : ""
}

export const ACTIVITY_STATUS_LABELS: Record<ActivityStatus, string> = {
  DRAFT: "Bản nháp",
  PENDING: "Chờ duyệt",
  REJECTED: "Từ chối",
  UPCOMING: "Sắp mở",
  REGISTRATION_OPEN: "Đang mở đăng ký",
  REGISTRATION_CLOSED: "Đã đóng đăng ký",
  IN_PROGRESS: "Đang diễn ra",
  ENDED: "Đã kết thúc",
  CANCELLED: "Đã hủy",
}

export const activityService = {
  getActivities: (params: ActivityQueryParams = {}) =>
    apiClient.get<PagedResult<ActivitySummary>>(
      `/activities${buildQuery({
        search: params.search,
        status: params.status,
        facultyId: params.facultyId,
        semesterId: params.semesterId,
        isMandatory: params.isMandatory,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 12,
      })}`,
    ),

  getArchivedActivities: (params: ActivityQueryParams = {}) =>
    apiClient.get<PagedResult<ActivitySummary>>(
      `/activities/archived${buildQuery({
        search: params.search,
        facultyId: params.facultyId,
        semesterId: params.semesterId,
        isMandatory: params.isMandatory,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 12,
      })}`,
    ),

  getById: (id: string) => apiClient.get<ActivityDetail>(`/activities/${id}`),

  create: (payload: CreateActivityPayload) =>
    apiClient.post<ActivityDetail>("/activities", payload),

  update: (id: string, payload: UpdateActivityPayload) =>
    apiClient.put<ActivityDetail>(`/activities/${id}`, payload),

  delete: (id: string) => apiClient.delete<void>(`/activities/${id}`),

  submit: (id: string) => apiClient.post<ActivityDetail>(`/activities/${id}/submit`),

  approve: (id: string) => apiClient.post<ActivityDetail>(`/activities/${id}/approve`),

  reject: (id: string, reason: string) =>
    apiClient.post<ActivityDetail>(`/activities/${id}/reject`, { reason }),

  cancel: (id: string, reason: string) =>
    apiClient.post<ActivityDetail>(`/activities/${id}/cancel`, { reason }),

  uploadCover: async (file: File, activityId: string): Promise<FileUploadResult> => {
    const form = new FormData()
    form.append("file", file)
    form.append("folder", "covers")
    form.append("activityId", activityId)
    return apiClient.post<FileUploadResult>("/files/upload", form)
  },

  getSignedUrl: (path: string) =>
    apiClient.get<{ signedUrl: string; expiresInSeconds: number }>(
      `/files/signed-url${buildQuery({ path })}`,
    ),
}
