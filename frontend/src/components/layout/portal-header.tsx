"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LogIn, LogOut, Menu, Shield, X } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"
import { UserAccountMenu } from "@/components/layout/user-account-menu"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

interface PortalNavLink {
  label: string
  href: string
  match: (pathname: string) => boolean
}

const PORTAL_NAV_LINKS: PortalNavLink[] = [
  {
    label: "Trang chủ",
    href: "/",
    match: (p) => p === "/",
  },
  {
    label: "Hoạt động",
    href: "/activities",
    match: (p) => p === "/activities" || p.startsWith("/activities/"),
  },
  {
    label: "Quy định 8.0 ngày",
    href: "/#quy-dinh",
    match: () => false,
  },
]

export function PortalHeader() {
  const pathname = usePathname()
  const { user, isAuthenticated, canAccessAdmin, logout } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)

  return (
    <header className="sticky top-0 z-chrome border-b border-sidebar-border bg-dthu-navy text-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        {/* Brand (DTHU Kit Faculty Header pattern) */}
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 text-white no-underline"
        >
          <Image
            src="/logokonen.png"
            alt="Logo Trường Đại học Đồng Tháp"
            width={36}
            height={36}
            priority
            className="size-9 shrink-0 rounded-full bg-white object-contain p-0.5"
          />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-control font-bold tracking-tight text-white">
              Quản lý hoạt động CTXH
            </span>
            <span className="hidden truncate text-micro font-normal text-sidebar-foreground/80 sm:block">
              Trường Đại học Đồng Tháp
            </span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex shrink-0 items-center gap-1 text-control font-medium"
        >
          {PORTAL_NAV_LINKS.map((item) => {
            const active = item.match(pathname)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 whitespace-nowrap transition-colors",
                  active
                    ? "bg-white/15 font-semibold text-white"
                    : "text-sidebar-foreground hover:bg-white/10 hover:text-white",
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* Desktop Account / Login */}
        <div className="hidden md:flex shrink-0 items-center gap-2">
          {isAuthenticated && user ? (
            <UserAccountMenu
              tone="navy"
              showAdminLink
              showHomeLink={pathname !== "/"}
            />
          ) : (
            <Button asChild size="sm" variant="secondary">
              <Link href="/login">
                <LogIn />
                Đăng nhập
              </Link>
            </Button>
          )}
        </div>

        {/* Mobile Actions */}
        <div className="flex md:hidden items-center gap-1">
          {isAuthenticated && user && (
            <UserAccountMenu
              tone="navy"
              showAdminLink
              showHomeLink={pathname !== "/"}
            />
          )}
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-md text-white hover:bg-white/10"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-sidebar-border bg-dthu-navy-dark px-4 py-3 md:hidden space-y-3">
          <nav className="flex flex-col gap-1 text-control">
            {PORTAL_NAV_LINKS.map((item) => {
              const active = item.match(pathname)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "rounded-md px-2.5 py-2 transition-colors",
                    active
                      ? "bg-white/15 font-semibold text-white"
                      : "text-sidebar-foreground hover:bg-white/10 hover:text-white",
                  )}
                >
                  {item.label}
                </Link>
              )
            })}
            {isAuthenticated && (
              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-2.5 py-2 text-sidebar-foreground hover:bg-white/10 hover:text-white"
              >
                Hồ sơ cá nhân
              </Link>
            )}
          </nav>

          <Separator className="bg-sidebar-border" />

          <div className="flex flex-col gap-2">
            {isAuthenticated && user ? (
              <>
                {canAccessAdmin && (
                  <Button asChild size="sm" variant="secondary" className="w-full">
                    <Link href="/admin" onClick={() => setMobileMenuOpen(false)}>
                      <Shield />
                      Trang quản trị
                    </Link>
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    void logout()
                  }}
                  className="w-full border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
                >
                  <LogOut />
                  Đăng xuất
                </Button>
              </>
            ) : (
              <Button asChild size="sm" variant="secondary" className="w-full">
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <LogIn />
                  Đăng nhập
                </Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
