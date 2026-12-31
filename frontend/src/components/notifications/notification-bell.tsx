"use client"

import * as React from "react"
import { Bell, CheckCheck } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { signalRClient } from "@/lib/signalr-client"
import { notificationService, type NotificationItem } from "@/services/notification-service"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

export function NotificationBell({ tone = "light" }: { tone?: "light" | "navy" }) {
  const { isAuthenticated } = useAuth()
  const [open, setOpen] = React.useState(false)
  const [items, setItems] = React.useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = React.useState(0)
  const [loading, setLoading] = React.useState(false)
  const [hasLoaded, setHasLoaded] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)

  const loadNotifications = React.useCallback(async () => {
    if (!isAuthenticated) return
    setLoading(true)
    try {
      const res = await notificationService.getMyNotifications({ page: 1, pageSize: 15 })
      setItems(res.items)
      setUnreadCount(res.unreadCount)
      setHasLoaded(true)
    } catch {
      // Non-blocking bell fetch
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated])

  React.useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false

    async function init() {
      try {
        const res = await notificationService.getMyNotifications({ page: 1, pageSize: 15 })
        if (!cancelled) {
          setItems(res.items)
          setUnreadCount(res.unreadCount)
          setHasLoaded(true)
        }
      } catch {
        // Non-blocking bell fetch
      }
    }

    void init()

    let unsubscribe: (() => void) | undefined
    void signalRClient.connect().then(() => {
      if (cancelled) return
      unsubscribe = signalRClient.on<NotificationItem>("NotificationReceived", (incoming) => {
        setItems((prev) => [incoming, ...prev.filter((i) => i.id !== incoming.id)].slice(0, 20))
        setUnreadCount((prev) => prev + 1)
      })
    })

    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [isAuthenticated])

  React.useEffect(() => {
    if (!open) return
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleOutsideClick)
    return () => document.removeEventListener("mousedown", handleOutsideClick)
  }, [open])

  const handleMarkRead = async (item: NotificationItem) => {
    if (item.isRead) return
    try {
      await notificationService.markAsRead(item.id)
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)))
      setUnreadCount((prev) => Math.max(0, prev - 1))
    } catch {
      // Ignore transient error
    }
  }

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return
    try {
      await notificationService.markAllAsRead()
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })))
      setUnreadCount(0)
    } catch {
      // Ignore transient error
    }
  }

  if (!isAuthenticated) return null

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => {
          const next = !open
          setOpen(next)
          if (next) void loadNotifications()
        }}
        aria-label="Thông báo"
        className={cn(
          "relative size-9 rounded-md",
          tone === "navy"
            ? "text-white hover:bg-white/10 hover:text-white"
            : "text-primary hover:bg-primary/[0.06] hover:text-primary",
        )}
      >
        <Bell className="size-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <Card className="absolute right-0 top-10 z-50 w-[min(360px,calc(100vw-2rem))] shadow-lg border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between gap-2 py-3 px-4">
            <div className="flex items-center gap-2">
              <CardTitle className="text-sm font-semibold">Thông báo</CardTitle>
              {unreadCount > 0 && <Badge variant="info">{unreadCount} mới</Badge>}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void handleMarkAllRead()}
              disabled={unreadCount === 0}
              className="h-7 px-2 text-xs"
            >
              <CheckCheck className="size-3.5" />
              Đọc tất cả
            </Button>
          </CardHeader>
          <Separator />
          <CardContent className="max-h-[360px] overflow-y-auto p-0">
            {loading && !hasLoaded && items.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted-foreground">Đang tải thông báo...</p>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">Chưa có thông báo nào.</p>
            ) : (
              <ul className="divide-y divide-border">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(item)}
                      className={cn(
                        "w-full text-left px-4 py-3 transition-colors hover:bg-muted/60",
                        !item.isRead && "bg-muted/40",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-foreground">{item.title}</p>
                        {!item.isRead && (
                          <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{item.content}</p>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        {new Date(item.createdAt).toLocaleString("vi-VN")}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
