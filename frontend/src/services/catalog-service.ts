import { apiClient, type PagedResult } from "@/lib/api-client"

export interface CatalogQueryParams {
  search?: string
  sortBy?: string
  sortOrder?: "asc" | "desc"
  page?: number
  pageSize?: number
}

export interface ClassQueryParams extends CatalogQueryParams {
  facultyId?: string
  cohortId?: string
}

export interface Faculty {
  id: string
  code: string
  name: string
  isActive: boolean
}

export interface Cohort {
  id: string
  code: string
  name: string
  admissionYear: number
}

export interface ClassRoom {
  id: string
  code: string
  name: string
  facultyId: string
  facultyCode: string
  facultyName: string
  cohortId: string
  cohortCode: string
  cohortName: string
}

export interface Semester {
  id: string
  name: string
  academicYear: string
  startDate: string
  endDate: string
  isCurrent: boolean
}

export interface ActivityCategory {
  id: string
  name: string
  description: string | null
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

export const catalogService = {
  // Faculties
  getFaculties: (params: CatalogQueryParams = {}) =>
    apiClient.get<PagedResult<Faculty>>(
      `/faculties${buildQuery({
        search: params.search,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
      })}`,
    ),
  createFaculty: (payload: Omit<Faculty, "id">) =>
    apiClient.post<Faculty>("/faculties", payload),
  updateFaculty: (id: string, payload: Omit<Faculty, "id">) =>
    apiClient.put<Faculty>(`/faculties/${id}`, payload),
  deleteFaculty: (id: string) => apiClient.delete<void>(`/faculties/${id}`),

  // Cohorts
  getCohorts: (params: CatalogQueryParams = {}) =>
    apiClient.get<PagedResult<Cohort>>(
      `/cohorts${buildQuery({
        search: params.search,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
      })}`,
    ),
  createCohort: (payload: Omit<Cohort, "id">) => apiClient.post<Cohort>("/cohorts", payload),
  updateCohort: (id: string, payload: Omit<Cohort, "id">) =>
    apiClient.put<Cohort>(`/cohorts/${id}`, payload),
  deleteCohort: (id: string) => apiClient.delete<void>(`/cohorts/${id}`),

  // Classes
  getClasses: (params: ClassQueryParams = {}) =>
    apiClient.get<PagedResult<ClassRoom>>(
      `/classes${buildQuery({
        facultyId: params.facultyId,
        cohortId: params.cohortId,
        search: params.search,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
      })}`,
    ),
  createClass: (payload: { code: string; name: string; facultyId: string; cohortId: string }) =>
    apiClient.post<ClassRoom>("/classes", payload),
  updateClass: (
    id: string,
    payload: { code: string; name: string; facultyId: string; cohortId: string },
  ) => apiClient.put<ClassRoom>(`/classes/${id}`, payload),
  deleteClass: (id: string) => apiClient.delete<void>(`/classes/${id}`),

  // Semesters
  getSemesters: (params: CatalogQueryParams = {}) =>
    apiClient.get<PagedResult<Semester>>(
      `/semesters${buildQuery({
        search: params.search,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
      })}`,
    ),
  createSemester: (payload: Omit<Semester, "id">) =>
    apiClient.post<Semester>("/semesters", payload),
  updateSemester: (id: string, payload: Omit<Semester, "id">) =>
    apiClient.put<Semester>(`/semesters/${id}`, payload),
  deleteSemester: (id: string) => apiClient.delete<void>(`/semesters/${id}`),

  // Activity Categories
  getActivityCategories: (params: CatalogQueryParams = {}) =>
    apiClient.get<PagedResult<ActivityCategory>>(
      `/activity-categories${buildQuery({
        search: params.search,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        page: params.page ?? 1,
        pageSize: params.pageSize ?? 20,
      })}`,
    ),
  createActivityCategory: (payload: { name: string; description: string | null }) =>
    apiClient.post<ActivityCategory>("/activity-categories", payload),
  updateActivityCategory: (id: string, payload: { name: string; description: string | null }) =>
    apiClient.put<ActivityCategory>(`/activity-categories/${id}`, payload),
  deleteActivityCategory: (id: string) =>
    apiClient.delete<void>(`/activity-categories/${id}`),
}
