import { apiClient, type PagedResult } from "@/lib/api-client"

export type RoleScopeType = "SCHOOL" | "FACULTY" | "EXTERNAL" | "SELF"

export interface RoleListItem {
  id: string
  code: string
  name: string
  scopeType: RoleScopeType
  isSystem: boolean
  permissionCount: number
  userCount: number
}

export interface RoleDetail {
  id: string
  code: string
  name: string
  scopeType: RoleScopeType
  isSystem: boolean
  permissionIds: string[]
}

export interface PermissionItem {
  id: string
  code: string
  module: string
  description: string
}

export interface PermissionGroup {
  module: string
  permissions: PermissionItem[]
}

export interface RoleQueryParams {
  search?: string
  sortBy?: string
  sortOrder?: "asc" | "desc"
  page?: number
  pageSize?: number
}

export interface CreateRolePayload {
  code: string
  name: string
  scopeType: RoleScopeType
}

export interface UpdateRolePayload {
  code: string
  name: string
  scopeType: RoleScopeType
}

export interface UserRoleAssignmentInput {
  roleId: string
  facultyId: string | null
}

export interface UserRoleAssignment {
  roleId: string
  roleCode: string
  roleName: string
  scopeType: RoleScopeType
  facultyId: string | null
  facultyCode: string | null
  facultyName: string | null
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

export const rbacService = {
  getRoles: (params: RoleQueryParams = {}) =>
    apiClient.get<PagedResult<RoleListItem>>(
      `/roles${buildQuery({
        search: params.search,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
      })}`,
    ),

  getRoleById: (id: string) => apiClient.get<RoleDetail>(`/roles/${id}`),

  createRole: (payload: CreateRolePayload) => apiClient.post<RoleDetail>("/roles", payload),

  updateRole: (id: string, payload: UpdateRolePayload) =>
    apiClient.put<RoleDetail>(`/roles/${id}`, payload),

  deleteRole: (id: string) => apiClient.delete<void>(`/roles/${id}`),

  getPermissions: () => apiClient.get<PermissionGroup[]>("/permissions"),

  updateRolePermissions: (id: string, permissionIds: string[]) =>
    apiClient.put<RoleDetail>(`/roles/${id}/permissions`, { permissionIds }),

  updateUserRoles: (userId: string, assignments: UserRoleAssignmentInput[]) =>
    apiClient.put<UserRoleAssignment[]>(`/users/${userId}/roles`, { assignments }),
}
