import { apiClient } from "@/lib/api-client"

export interface NotificationItem {
  id: string
  type: string
  title: string
  content: string
  referenceId: string | null
  isRead: boolean
  createdAt: string
}

export interface NotificationPagedResponse {
  items: NotificationItem[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  unreadCount: number
}

export const notificationService = {
  getMyNotifications(params?: { isRead?: boolean; page?: number; pageSize?: number }) {
    const query = new URLSearchParams()
    if (params?.isRead !== undefined) query.set("isRead", String(params.isRead))
    if (params?.page) query.set("page", String(params.page))
    if (params?.pageSize) query.set("pageSize", String(params.pageSize))
    const qs = query.toString()
    return apiClient.get<NotificationPagedResponse>(`/notifications${qs ? `?${qs}` : ""}`)
  },

  markAsRead(id: string) {
    return apiClient.patch<void>(`/notifications/${id}/read`)
  },

  markAllAsRead() {
    return apiClient.patch<void>("/notifications/read-all")
  },
}
