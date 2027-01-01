"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import { apiClient, ApiError, setAccessTokenProvider, setUnauthorizedRefreshHandler } from "@/lib/api-client"

export interface AuthUser {
  id: string
  studentCode: string | null
  email: string
  fullName: string
  avatarUrl: string | null
  mustChangePassword: boolean
  roles: string[]
  permissions: string[]
}

interface AuthTokenResponse {
  accessToken: string
  refreshToken: string
  expiresAtUtc: string
  mustChangePassword: boolean
  user: AuthUser
}

interface ChangePasswordResponse {
  message: string
  accessToken: string
  refreshToken: string
  expiresAtUtc: string
  mustChangePassword: boolean
}

interface AuthContextValue {
  user: AuthUser | null
  isLoading: boolean
  isAuthenticated: boolean
  canAccessAdmin: boolean
  hasPermission: (permissionCode: string) => boolean
  hasAnyPermission: (permissionCodes: string[]) => boolean
  login: (identifier: string, password: string) => Promise<AuthTokenResponse>
  logout: () => Promise<void>
  changePassword: (
    currentPassword: string,
    newPassword: string,
    confirmNewPassword: string,
  ) => Promise<ChangePasswordResponse>
}

const ACCESS_TOKEN_KEY = "ctxh_access_token"
const REFRESH_TOKEN_KEY = "ctxh_refresh_token"
const USER_KEY = "ctxh_user"

const ADMIN_PERMISSIONS = [
  "roles.manage",
  "catalogs.manage",
  "users.manage",
  "users.import",
  "activities.create",
  "activities.manage",
  "activities.approve",
  "registrations.manage",
  "attendance.manage",
  "reports.view",
  "reports.export",
  "audit.view",
]

const AuthContext = React.createContext<AuthContextValue | null>(null)

function readStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(USER_KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = React.useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)

  const clearSession = React.useCallback(() => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(ACCESS_TOKEN_KEY)
      window.localStorage.removeItem(REFRESH_TOKEN_KEY)
      window.localStorage.removeItem(USER_KEY)
    }
    setUser(null)
  }, [])

  const persistSession = React.useCallback((accessToken: string, refreshToken: string, nextUser: AuthUser) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
      window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
      window.localStorage.setItem(USER_KEY, JSON.stringify(nextUser))
    }
    setUser(nextUser)
  }, [])

  const refreshPromiseRef = React.useRef<Promise<string | null> | null>(null)

  const refreshAccessToken = React.useCallback(async (): Promise<string | null> => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current
    }

    const run = (async () => {
      const refreshToken = typeof window !== "undefined" ? window.localStorage.getItem(REFRESH_TOKEN_KEY) : null
      if (!refreshToken) return null

      try {
        const refreshed = await apiClient.post<AuthTokenResponse>(
          "/auth/refresh",
          { refreshToken },
          { skipAuth: true },
        )
        persistSession(refreshed.accessToken, refreshed.refreshToken, refreshed.user)
        return refreshed.accessToken
      } catch {
        clearSession()
        return null
      } finally {
        refreshPromiseRef.current = null
      }
    })()

    refreshPromiseRef.current = run
    return run
  }, [clearSession, persistSession])

  React.useEffect(() => {
    setAccessTokenProvider(() => {
      if (typeof window === "undefined") return null
      return window.localStorage.getItem(ACCESS_TOKEN_KEY)
    })
    setUnauthorizedRefreshHandler(refreshAccessToken)

    return () => {
      setUnauthorizedRefreshHandler(null)
    }
  }, [refreshAccessToken])

  React.useEffect(() => {
    let cancelled = false

    async function hydrate() {
      const storedUser = readStoredUser()
      const accessToken = typeof window !== "undefined" ? window.localStorage.getItem(ACCESS_TOKEN_KEY) : null
      const refreshToken = typeof window !== "undefined" ? window.localStorage.getItem(REFRESH_TOKEN_KEY) : null

      if (!accessToken) {
        if (!cancelled) setIsLoading(false)
        return
      }

      if (storedUser && !cancelled) {
        setUser(storedUser)
      }

      if (storedUser?.mustChangePassword) {
        if (!cancelled) setIsLoading(false)
        return
      }

      try {
        const freshUser = await apiClient.get<AuthUser>("/auth/me")
        if (!cancelled) {
          window.localStorage.setItem(USER_KEY, JSON.stringify(freshUser))
          setUser(freshUser)
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401 && refreshToken) {
          try {
            const refreshed = await apiClient.post<AuthTokenResponse>(
              "/auth/refresh",
              { refreshToken },
              { skipAuth: true },
            )
            if (!cancelled) {
              persistSession(refreshed.accessToken, refreshed.refreshToken, refreshed.user)
            }
          } catch {
            if (!cancelled) clearSession()
          }
        } else if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          if (!cancelled && !storedUser?.mustChangePassword) {
            clearSession()
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void hydrate()
    return () => {
      cancelled = true
    }
  }, [clearSession, persistSession])

  React.useEffect(() => {
    if (isLoading || !user) return
    if (user.mustChangePassword && pathname !== "/force-change-password" && pathname !== "/login") {
      router.replace("/force-change-password")
    }
  }, [isLoading, user, pathname, router])

  const login = React.useCallback(
    async (identifier: string, password: string) => {
      const response = await apiClient.post<AuthTokenResponse>(
        "/auth/login",
        { identifier, password },
        { skipAuth: true },
      )
      persistSession(response.accessToken, response.refreshToken, response.user)
      return response
    },
    [persistSession],
  )

  const logout = React.useCallback(async () => {
    const refreshToken = typeof window !== "undefined" ? window.localStorage.getItem(REFRESH_TOKEN_KEY) : null
    try {
      if (refreshToken) {
        await apiClient.post("/auth/logout", { refreshToken })
      }
    } catch {
      // Clear local session regardless of network error
    } finally {
      clearSession()
      router.push("/login")
    }
  }, [clearSession, router])

  const changePassword = React.useCallback(
    async (currentPassword: string, newPassword: string, confirmNewPassword: string) => {
      const response = await apiClient.post<ChangePasswordResponse>("/auth/change-password", {
        currentPassword,
        newPassword,
        confirmNewPassword,
      })

      if (typeof window !== "undefined") {
        window.localStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken)
        window.localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken)
      }

      if (user) {
        const updatedUser: AuthUser = { ...user, mustChangePassword: response.mustChangePassword }
        if (typeof window !== "undefined") {
          window.localStorage.setItem(USER_KEY, JSON.stringify(updatedUser))
        }
        setUser(updatedUser)
      }

      return response
    },
    [user],
  )

  const hasPermission = React.useCallback(
    (permissionCode: string) => Boolean(user?.permissions.includes(permissionCode)),
    [user],
  )

  const hasAnyPermission = React.useCallback(
    (permissionCodes: string[]) => permissionCodes.some((code) => Boolean(user?.permissions.includes(code))),
    [user],
  )

  const canAccessAdmin = React.useMemo(() => {
    if (!user) return false
    return ADMIN_PERMISSIONS.some((p) => user.permissions.includes(p))
  }, [user])

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      canAccessAdmin,
      hasPermission,
      hasAnyPermission,
      login,
      logout,
      changePassword,
    }),
    [user, isLoading, canAccessAdmin, hasPermission, hasAnyPermission, login, logout, changePassword],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider")
  }
  return ctx
}
