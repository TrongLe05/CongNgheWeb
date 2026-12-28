import { apiClient, PagedResult } from "@/lib/api-client"

export interface AttendanceSessionDto {
  sessionId: string
  activityId: string
  sessionType: "MAIN_ATTENDANCE" | "AUTO_FALLBACK" | "MANUAL" | "QR"
  openedAt: string
  expiresAt: string | null
  closedAt: string | null
  requiresOrganizerApproval: boolean
  qrToken: string | null
}

export interface CloseAttendanceSessionResponse {
  sessionId: string
  closedAt: string
  validCount: number
  anomalyCount: number
  totalCount: number
}

export interface CheckInRequest {
  method: "GPS_BUTTON" | "QR"
  latitude?: number | null
  longitude?: number | null
  qrToken?: string | null
}

export interface CheckInResponse {
  recordId: string
  status: string
  distanceToVenueMeters: number | null
  distanceToClusterMeters: number | null
  anomalyReason: string | null
}

export interface AttendanceRecordDto {
  recordId: string
  sessionId: string
  activityId: string
  userId: string
  studentCode: string
  fullName: string
  method: string
  latitude: number | null
  longitude: number | null
  distanceToVenueMeters: number | null
  distanceToClusterMeters: number | null
  status: string
  anomalyReason: string | null
  reviewerNote: string | null
  checkedAt: string
  reviewedAt: string | null
}

export interface AttendanceAppealDto {
  id: string
  attendanceRecordId: string | null
  activityId: string
  userId: string
  studentCode: string
  fullName: string
  reason: string
  evidenceUrls: string[]
  status: string
  reviewerNote: string | null
  reviewedBy: string | null
  createdAt: string
}

export interface SignedUrlResponse {
  signedUrl: string
  expiresInSeconds: number
}

export interface FileUploadResult {
  objectPath: string
  fileName: string
  contentType: string
  sizeBytes: number
}

export const attendanceService = {
  getSessions(activityId: string) {
    return apiClient.get<AttendanceSessionDto[]>(`/activities/${activityId}/attendance-sessions`)
  },

  openSession(activityId: string, payload: { sessionType: string; durationMinutes: number }) {
    return apiClient.post<AttendanceSessionDto>(`/activities/${activityId}/attendance-sessions`, payload)
  },

  closeSession(sessionId: string) {
    return apiClient.post<CloseAttendanceSessionResponse>(`/attendance-sessions/${sessionId}/close`)
  },

  checkIn(sessionId: string, payload: CheckInRequest) {
    return apiClient.post<CheckInResponse>(`/attendance-sessions/${sessionId}/check-in`, payload)
  },

  recordManual(activityId: string, userIds: string[]) {
    return apiClient.post<{ sessionId: string; markedCount: number; skippedCount: number }>(
      `/activities/${activityId}/attendance-records/manual`,
      { userIds },
    )
  },

  approveAutoFallback(sessionId: string, approvedUserIds: string[]) {
    return apiClient.post<{ sessionId: string; approvedCount: number; creditedCount: number }>(
      `/attendance-sessions/${sessionId}/approve-auto`,
      { approvedUserIds },
    )
  },

  getRecords(
    activityId: string,
    params?: { status?: string; search?: string; sortBy?: string; sortOrder?: string; page?: number; pageSize?: number },
  ) {
    const query = new URLSearchParams()
    if (params?.status) query.set("status", params.status)
    if (params?.search) query.set("search", params.search)
    if (params?.sortBy) query.set("sortBy", params.sortBy)
    if (params?.sortOrder) query.set("sortOrder", params.sortOrder)
    if (params?.page) query.set("page", String(params.page))
    if (params?.pageSize) query.set("pageSize", String(params.pageSize))
    const qs = query.toString()
    return apiClient.get<PagedResult<AttendanceRecordDto>>(
      `/activities/${activityId}/attendance-records${qs ? `?${qs}` : ""}`,
    )
  },

  getAnomalies(
    activityId: string,
    params?: { search?: string; sortBy?: string; sortOrder?: string; page?: number; pageSize?: number },
  ) {
    const query = new URLSearchParams()
    if (params?.search) query.set("search", params.search)
    if (params?.sortBy) query.set("sortBy", params.sortBy)
    if (params?.sortOrder) query.set("sortOrder", params.sortOrder)
    if (params?.page) query.set("page", String(params.page))
    if (params?.pageSize) query.set("pageSize", String(params.pageSize))
    const qs = query.toString()
    return apiClient.get<PagedResult<AttendanceRecordDto>>(
      `/activities/${activityId}/attendance-records/anomalies${qs ? `?${qs}` : ""}`,
    )
  },

  reviewRecord(recordId: string, approved: boolean, note?: string) {
    return apiClient.patch<AttendanceRecordDto>(`/attendance-records/${recordId}/review`, {
      approved,
      note: note ?? null,
    })
  },

  getAppeals(
    activityId: string,
    params?: { status?: string; search?: string; sortBy?: string; sortOrder?: string; page?: number; pageSize?: number },
  ) {
    const query = new URLSearchParams()
    if (params?.status) query.set("status", params.status)
    if (params?.search) query.set("search", params.search)
    if (params?.sortBy) query.set("sortBy", params.sortBy)
    if (params?.sortOrder) query.set("sortOrder", params.sortOrder)
    if (params?.page) query.set("page", String(params.page))
    if (params?.pageSize) query.set("pageSize", String(params.pageSize))
    const qs = query.toString()
    return apiClient.get<PagedResult<AttendanceAppealDto>>(
      `/activities/${activityId}/appeals${qs ? `?${qs}` : ""}`,
    )
  },

  createAppeal(
    activityId: string,
    payload: { attendanceRecordId: string | null; reason: string; evidenceUrls: string[] },
  ) {
    return apiClient.post<AttendanceAppealDto>(`/activities/${activityId}/appeals`, payload)
  },

  reviewAppeal(appealId: string, approved: boolean, reviewerNote?: string) {
    return apiClient.patch<AttendanceAppealDto>(`/appeals/${appealId}/review`, {
      approved,
      reviewerNote: reviewerNote ?? null,
    })
  },

  uploadEvidence(activityId: string, file: File) {
    const formData = new FormData()
    formData.append("file", file)
    formData.append("folder", "evidences")
    formData.append("activityId", activityId)
    return apiClient.post<FileUploadResult>("/files/upload", formData)
  },

  getSignedUrl(path: string) {
    return apiClient.get<SignedUrlResponse>(`/files/signed-url?path=${encodeURIComponent(path)}`)
  },
}
