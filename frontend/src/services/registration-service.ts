import { apiClient, type PagedResult } from "@/lib/api-client"
import type { ActivityWhitelistRule, FileUploadResult } from "@/services/activity-service"

export type RegistrationStatus =
  | "REGISTERED"
  | "WAITLISTED"
  | "CANCEL_PENDING"
  | "CANCELLED"
  | "EXCUSED"
  | "COMPLETED"
  | "ABSENT"

export type RegistrationType = "NORMAL" | "MANDATORY" | "WHITELIST_SEPARATE"

export interface RegistrationResult {
  registrationId: string
  activityId: string
  registrationType: RegistrationType
  status: RegistrationStatus
  waitlistPosition: number | null
  registeredAt: string
}

export interface MyRegistrationStatus {
  registrationId: string | null
  registrationType: RegistrationType | null
  status: RegistrationStatus | null
  waitlistPosition: number | null
  cancelReason: string | null
  cancelReviewerNote: string | null
  registeredAt: string | null
}

export interface RegistrationListItem {
  id: string
  activityId: string
  userId: string
  studentCode: string | null
  fullName: string
  email: string
  className: string | null
  facultyName: string | null
  registrationType: RegistrationType
  status: RegistrationStatus
  cancelReason: string | null
  cancelEvidenceUrls: string[]
  cancelReviewerNote: string | null
  registeredAt: string
}

export interface RegistrationQueryParams {
  status?: string
  registrationType?: string
  search?: string
  sortBy?: string
  sortOrder?: "asc" | "desc"
  page?: number
  pageSize?: number
}

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  REGISTERED: "Đã đăng ký",
  WAITLISTED: "Danh sách chờ",
  CANCEL_PENDING: "Chờ duyệt hủy/xin phép",
  CANCELLED: "Đã hủy",
  EXCUSED: "Đã duyệt xin phép",
  COMPLETED: "Hoàn thành",
  ABSENT: "Vắng mặt",
}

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

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "")

export const registrationService = {
  register: (activityId: string) =>
    apiClient.post<RegistrationResult>(`/activities/${activityId}/registrations`),

  getMyRegistration: (activityId: string) =>
    apiClient.get<MyRegistrationStatus>(`/activities/${activityId}/registrations/me`),

  cancelOwn: (activityId: string) =>
    apiClient.delete<void>(`/activities/${activityId}/registrations/me`),

  submitCancelRequest: (activityId: string, reason: string, evidenceUrls: string[]) =>
    apiClient.post<RegistrationResult>(`/activities/${activityId}/registrations/me/cancel-request`, {
      reason,
      evidenceUrls,
    }),

  reviewCancelRequest: (
    activityId: string,
    regId: string,
    approved: boolean,
    reviewerNote?: string,
  ) =>
    apiClient.patch<RegistrationResult>(
      `/activities/${activityId}/registrations/${regId}/cancel-review`,
      { approved, reviewerNote: reviewerNote || null },
    ),

  removeStudent: (activityId: string, regId: string, reason: string) =>
    apiClient.delete<void>(`/activities/${activityId}/registrations/${regId}`, {
      body: { reason },
    }),

  getRegistrations: (activityId: string, params: RegistrationQueryParams = {}) =>
    apiClient.get<PagedResult<RegistrationListItem>>(
      `/activities/${activityId}/registrations${buildQuery({
        status: params.status,
        registrationType: params.registrationType,
        search: params.search,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
      })}`,
    ),

  getWhitelists: (activityId: string) =>
    apiClient.get<ActivityWhitelistRule[]>(`/activities/${activityId}/whitelists`),

  updateWhitelists: (activityId: string, whitelists: Omit<ActivityWhitelistRule, "id">[]) =>
    apiClient.put<ActivityWhitelistRule[]>(`/activities/${activityId}/whitelists`, { whitelists }),

  uploadEvidence: async (file: File, activityId: string): Promise<FileUploadResult> => {
    const form = new FormData()
    form.append("file", file)
    form.append("folder", "evidences")
    form.append("activityId", activityId)
    return apiClient.post<FileUploadResult>("/files/upload", form)
  },

  downloadExportExcel: async (activityId: string): Promise<void> => {
    const token =
      typeof window !== "undefined" ? window.localStorage.getItem("ctxh_access_token") : null
    const headers: Record<string, string> = {}
    if (token) headers.Authorization = `Bearer ${token}`

    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 30_000)

    try {
      const res = await fetch(`${API_BASE_URL}/activities/${activityId}/registrations/export`, {
        method: "GET",
        headers,
        signal: controller.signal,
      })
      if (res.status === 204) {
        throw new Error("Không có dữ liệu đăng ký để xuất Excel.")
      }
      if (!res.ok) {
        throw new Error(`Xuất Excel thất bại (HTTP ${res.status}).`)
      }
      const blob = await res.blob()
      if (blob.size === 0) {
        throw new Error("Tệp Excel xuất ra trống, vui lòng thử lại.")
      }
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `danh-sach-dang-ky-${activityId}.xlsx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new Error("Yêu cầu xuất Excel quá thời gian chờ. Vui lòng thử lại.")
      }
      throw err
    } finally {
      window.clearTimeout(timeoutId)
    }
  },
}
