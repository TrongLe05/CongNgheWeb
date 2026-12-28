import { apiClient, type PagedResult } from "@/lib/api-client"

export interface AuditLogItem {
  id: string
  actorId: string | null
  actorName: string | null
  action: string
  entityName: string
  entityId: string | null
  beforeData: string | null
  afterData: string | null
  ipAddress: string | null
  createdAt: string
}

export interface AuditLogQueryParams {
  actorId?: string
  entityName?: string
  action?: string
  fromUtc?: string
  toUtc?: string
  sortBy?: string
  sortOrder?: "asc" | "desc"
  page?: number
  pageSize?: number
}

export const auditService = {
  getAuditLogs(params: AuditLogQueryParams = {}) {
    const sp = new URLSearchParams()
    if (params.actorId) sp.set("actorId", params.actorId)
    if (params.entityName) sp.set("entityName", params.entityName)
    if (params.action) sp.set("action", params.action)
    if (params.fromUtc) sp.set("fromUtc", params.fromUtc)
    if (params.toUtc) sp.set("toUtc", params.toUtc)
    if (params.sortBy) sp.set("sortBy", params.sortBy)
    if (params.sortOrder) sp.set("sortOrder", params.sortOrder)
    sp.set("page", String(params.page ?? 1))
    sp.set("pageSize", String(params.pageSize ?? 20))
    return apiClient.get<PagedResult<AuditLogItem>>(`/audit-logs?${sp.toString()}`)
  },
}
