import { apiClient, type PagedResult } from "@/lib/api-client"

export type PasswordMode = "MSSV_AT_FACULTY" | "RANDOM_STRONG"

export interface UserRoleBrief {
  roleId: string
  roleCode: string
  roleName: string
  scopeType: "SCHOOL" | "FACULTY" | "EXTERNAL" | "SELF"
  facultyId: string | null
  facultyCode: string | null
  facultyName: string | null
}

export interface UserListItem {
  id: string
  studentCode: string | null
  email: string
  fullName: string
  phone: string | null
  facultyId: string | null
  facultyCode: string | null
  facultyName: string | null
  classId: string | null
  classCode: string | null
  cohortId: string | null
  cohortCode: string | null
  isLocked: boolean
  mustChangePassword: boolean
  createdAt: string
  roles: UserRoleBrief[]
}

export interface UserDetail {
  id: string
  studentCode: string | null
  email: string
  fullName: string
  avatarUrl: string | null
  phone: string | null
  address: string | null
  facultyId: string | null
  facultyCode: string | null
  facultyName: string | null
  classId: string | null
  classCode: string | null
  className: string | null
  cohortId: string | null
  cohortCode: string | null
  cohortName: string | null
  isLocked: boolean
  mustChangePassword: boolean
  createdAt: string
  roles: UserRoleBrief[]
  permissions: string[]
}

export interface RoleAssignmentPayload {
  roleId: string
  facultyId: string | null
}

export interface CreateUserPayload {
  studentCode: string | null
  email: string
  fullName: string
  phone: string | null
  address: string | null
  facultyId: string | null
  classId: string | null
  cohortId: string | null
  passwordMode: PasswordMode
  roleAssignments: RoleAssignmentPayload[]
}

export interface CreateUserResponse {
  user: UserDetail
  generatedPassword: string
}

export interface UpdateUserPayload {
  studentCode: string | null
  email: string
  fullName: string
  phone: string | null
  address: string | null
  facultyId: string | null
  classId: string | null
  cohortId: string | null
}

export interface ResetPasswordAdminResponse {
  userId: string
  generatedPassword: string
  mustChangePassword: boolean
}

export interface ImportRowError {
  rowNumber: number
  reason: string
}

export interface GeneratedCredentialItem {
  rowNumber: number
  studentCode: string
  email: string
  fullName: string
  temporaryPassword: string
}

export interface ImportStudentsResult {
  importedCount: number
  failedCount: number
  errors: ImportRowError[]
  generatedCredentials: GeneratedCredentialItem[]
}

export interface UpdateMyProfilePayload {
  avatarUrl?: string | null
  phone?: string | null
  address?: string | null
}

export interface SocialWorkHistoryItem {
  activityId: string
  title: string
  startTime: string
  registrationStatus: string
  daysAwarded: number
  visualState: "WIN_GREEN" | "LOSS_RED" | "NEUTRAL"
  hasDisciplineWarning: boolean
}

export interface SocialWorkSummary {
  totalDays: number
  targetDays: number
  isCompleted: boolean
  history: PagedResult<SocialWorkHistoryItem>
}

export interface LookupFaculty {
  id: string
  code: string
  name: string
}

export interface LookupCohort {
  id: string
  code: string
  name: string
}

export interface LookupClass {
  id: string
  code: string
  name: string
  facultyId: string
  cohortId: string
}

export interface LookupRole {
  id: string
  code: string
  name: string
  scopeType: "SCHOOL" | "FACULTY" | "EXTERNAL" | "SELF"
}

export interface UserQueryParams {
  search?: string
  facultyId?: string
  classId?: string
  roleId?: string
  isLocked?: boolean
  sortBy?: string
  sortOrder?: "asc" | "desc"
  page?: number
  pageSize?: number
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

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "")

export const userService = {
  // Profile (/me)
  getMyProfile: () => apiClient.get<UserDetail>("/users/me"),
  updateMyProfile: (payload: UpdateMyProfilePayload) =>
    apiClient.patch<UserDetail>("/users/me", payload),
  getMySocialWorkSummary: (page = 1, pageSize = 20) =>
    apiClient.get<SocialWorkSummary>(
      `/users/me/social-work-summary${buildQuery({ page, pageSize })}`,
    ),
  changeMyPassword: (currentPassword: string, newPassword: string) =>
    apiClient.post("/auth/change-password", { currentPassword, newPassword }),
  uploadAvatar: (file: File) => {
    const formData = new FormData()
    formData.append("file", file)
    formData.append("folder", "avatars")
    return apiClient.post<{ objectPath: string }>("/files/upload", formData)
  },
  getSignedFileUrl: (objectPath: string) =>
    apiClient.get<{ signedUrl: string }>(`/files/signed-url${buildQuery({ path: objectPath })}`),

  // Admin Users
  getUsers: (params: UserQueryParams = {}) =>
    apiClient.get<PagedResult<UserListItem>>(
      `/users${buildQuery({
        search: params.search,
        facultyId: params.facultyId,
        classId: params.classId,
        roleId: params.roleId,
        isLocked: params.isLocked,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
      })}`,
    ),
  getUserById: (id: string) => apiClient.get<UserDetail>(`/users/${id}`),
  createUser: (payload: CreateUserPayload) =>
    apiClient.post<CreateUserResponse>("/users", payload),
  updateUser: (id: string, payload: UpdateUserPayload) =>
    apiClient.put<UserDetail>(`/users/${id}`, payload),
  setLockStatus: (id: string, isLocked: boolean) =>
    apiClient.patch<UserDetail>(`/users/${id}/lock`, { isLocked }),
  resetPassword: (id: string, passwordMode: PasswordMode) =>
    apiClient.post<ResetPasswordAdminResponse>(`/users/${id}/reset-password`, { passwordMode }),
  deleteUser: (id: string) => apiClient.delete<void>(`/users/${id}`),
  updateUserRoles: (userId: string, assignments: RoleAssignmentPayload[]) =>
    apiClient.put<UserRoleBrief[]>(`/users/${userId}/roles`, { assignments }),
  importStudents: (file: File, classId: string, passwordMode: PasswordMode) => {
    const formData = new FormData()
    formData.append("file", file)
    formData.append("classId", classId)
    formData.append("passwordMode", passwordMode)
    return apiClient.post<ImportStudentsResult>("/users/import", formData)
  },
  downloadImportTemplate: async () => {
    const token =
      typeof window !== "undefined" ? window.localStorage.getItem("ctxh_access_token") : null
    const res = await fetch(`${API_BASE_URL}/users/import-template`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
    if (!res.ok) {
      throw new Error("Không thể tải file mẫu import.")
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "students-import-template.xlsx"
    link.click()
    URL.revokeObjectURL(url)
  },

  // Catalog & role lookups for filters/modals
  getLookupFaculties: () =>
    apiClient.get<PagedResult<LookupFaculty>>("/faculties?page=1&pageSize=100"),
  getLookupCohorts: () =>
    apiClient.get<PagedResult<LookupCohort>>("/cohorts?page=1&pageSize=100"),
  getLookupClasses: (facultyId?: string) =>
    apiClient.get<PagedResult<LookupClass>>(
      `/classes${buildQuery({ facultyId, page: 1, pageSize: 100 })}`,
    ),
  getLookupRoles: () =>
    apiClient.get<PagedResult<LookupRole>>("/roles?page=1&pageSize=100"),
}
