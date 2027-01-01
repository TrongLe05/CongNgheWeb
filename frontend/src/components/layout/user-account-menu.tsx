"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { ChevronDown, Home, LogOut, Moon, Shield, ShieldCheck, Sun, User } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"
import { NotificationBell } from "@/components/notifications/notification-bell"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

const THEME_STORAGE_KEY = "ctxh_theme"
const THEME_EVENT = "ctxh-theme-change"

function subscribeTheme(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {}
  const handler = () => onStoreChange()
  window.addEventListener(THEME_EVENT, handler)
  window.addEventListener("storage", handler)
  return () => {
    window.removeEventListener(THEME_EVENT, handler)
    window.removeEventListener("storage", handler)
  }
}

function getThemeSnapshot(): boolean {
  if (typeof window === "undefined") return false
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
  return saved === "dark" || (saved === null && document.documentElement.classList.contains("dark"))
}

function getServerThemeSnapshot(): boolean {
  return false
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "U"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function getHandle(email: string, studentCode: string | null): string {
  if (studentCode && studentCode.trim()) return `@${studentCode.trim()}`
  const localPart = email.split("@")[0]?.trim()
  return localPart ? `@${localPart}` : "@user"
}

export interface UserAccountMenuProps {
  /** Visual surface tone of the parent header ("navy" for DTHU Navy bar, "light" for white bar). */
  tone?: "light" | "navy"
  /** Show "Trang quản trị" inside the dropdown when the user has admin permissions. */
  showAdminLink?: boolean
  /** Show "Về trang chủ" inside the dropdown (e.g. when inside /admin). */
  showHomeLink?: boolean
  /** Include the notification bell and divider to the left of the account trigger. */
  showNotificationBell?: boolean
  className?: string
}

export function UserAccountMenu({
  tone = "light",
  showAdminLink = false,
  showHomeLink = false,
  showNotificationBell = true,
  className,
}: UserAccountMenuProps) {
  const router = useRouter()
  const { user, isAuthenticated, canAccessAdmin, logout } = useAuth()
  const dark = React.useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  )

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
  }, [dark])

  const handleToggleTheme = React.useCallback(() => {
    if (typeof window === "undefined") return
    const next = !getThemeSnapshot()
    document.documentElement.classList.toggle("dark", next)
    window.localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light")
    window.dispatchEvent(new Event(THEME_EVENT))
  }, [])

  if (!isAuthenticated || !user) return null

  const initials = getInitials(user.fullName)
  const handle = getHandle(user.email, user.studentCode)
  const isNavy = tone === "navy"

  return (
    <div className={cn("flex items-center gap-1.5 sm:gap-2", className)}>
      {showNotificationBell && (
        <>
          <NotificationBell tone={tone} />
          <span
            aria-hidden
            className={cn(
              "mx-0.5 h-6 w-px shrink-0",
              isNavy ? "bg-white/20" : "bg-border",
            )}
          />
        </>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Tài khoản"
            className={cn(
              "relative inline-flex h-11 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent px-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
              isNavy
                ? "text-white hover:bg-white/10 focus-visible:outline-white/70"
                : "text-primary hover:bg-primary/[0.06] focus-visible:outline-ring",
            )}
          >
            <span className="flex items-center gap-2">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-success text-xs leading-3 font-medium text-success-foreground">
                {initials}
              </span>
              <span className="hidden flex-col justify-center leading-tight sm:flex">
                <span
                  className={cn(
                    "flex items-center gap-1 text-small font-semibold whitespace-nowrap",
                    isNavy ? "text-white" : "text-primary",
                  )}
                >
                  <span className="max-w-[140px] truncate">{user.fullName}</span>
                  <ChevronDown
                    className={cn(
                      "size-3.5 shrink-0",
                      isNavy ? "text-sidebar-foreground" : "text-subtle-foreground",
                    )}
                    aria-hidden
                  />
                </span>
                <span
                  className={cn(
                    "max-w-[150px] truncate text-tiny whitespace-nowrap",
                    isNavy ? "text-sidebar-foreground/85" : "text-subtle-foreground",
                  )}
                >
                  {handle}
                </span>
              </span>
            </span>
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="truncate">{user.fullName}</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => router.push("/profile")}>
            <User />
            Thông tin cá nhân
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => router.push("/profile#bao-mat")}>
            <ShieldCheck />
            Bảo mật tài khoản
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={handleToggleTheme}>
            {dark ? <Sun /> : <Moon />}
            {dark ? "Giao diện sáng" : "Giao diện tối"}
          </DropdownMenuItem>
          {showAdminLink && canAccessAdmin && (
            <DropdownMenuItem onSelect={() => router.push("/admin")}>
              <Shield />
              Trang quản trị
            </DropdownMenuItem>
          )}
          {showHomeLink && (
            <DropdownMenuItem onSelect={() => router.push("/")}>
              <Home />
              Về trang chủ
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => void logout()}>
            <LogOut />
            Đăng xuất
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
