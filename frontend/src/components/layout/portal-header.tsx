"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { CalendarDays, Home, LogIn, LogOut, Menu, Shield, User } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { cn } from "@/lib/utils"
import { UserAccountMenu } from "@/components/layout/user-account-menu"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"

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
    label: "Hoạt động CTXH",
    href: "/activities",
    match: (p) => p === "/activities" || p.startsWith("/activities/"),
  },
  {
    label: "Quy trình",
    href: "/#quy-trinh",
    match: () => false,
  },
  {
    label: "Quy định 8.0 ngày",
    href: "/#quy-dinh",
    match: () => false,
  },
]

export const PortalHeader = React.memo(function PortalHeader() {
  const pathname = usePathname()
  const { user, isAuthenticated, canAccessAdmin, logout } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)

  const closeMobile = React.useCallback(() => setMobileMenuOpen(false), [])

  return (
    <header className="sticky top-0 z-chrome border-b-[3px] border-brand-red bg-brand-blue text-brand-white shadow-sm">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:inline-flex focus:min-h-10 focus:items-center focus:rounded-md focus:bg-brand-white focus:px-4 focus:py-2 focus:text-control focus:font-semibold focus:text-brand-blue focus:shadow-lg"
      >
        Bỏ qua đến nội dung chính
      </a>
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Institutional Brand */}
        <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-md text-brand-white no-underline focus-visible:outline-white">
          <Image
            src="/logokonen.png"
            alt="Logo Trường Đại học Đồng Tháp"
            width={38}
            height={38}
            priority
            className="size-9 shrink-0 rounded-full bg-brand-white object-contain p-0.5"
          />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-control font-bold tracking-tight text-brand-white">
              Cổng Công tác Xã hội
            </span>
            <span className="hidden truncate text-micro font-normal text-brand-ice sm:block">
              Trường Đại học Đồng Tháp
            </span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden shrink-0 items-center gap-1 text-control font-medium md:flex"
        >
          {PORTAL_NAV_LINKS.map((item) => {
            const active = item.match(pathname)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-md px-3.5 py-2 whitespace-nowrap no-underline transition-colors focus-visible:outline-white",
                  active
                    ? "bg-brand-blue-dark font-semibold text-brand-white shadow-[inset_0_-2px_0_var(--brand-sky)]"
                    : "text-brand-white/95 hover:bg-brand-blue-dark hover:text-brand-white",
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* Desktop Account / Login */}
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          {isAuthenticated && user ? (
            <UserAccountMenu tone="navy" showAdminLink showHomeLink={pathname !== "/"} />
          ) : (
            <Button
              asChild
              size="default"
              className="border-brand-white bg-brand-white font-semibold text-brand-blue hover:border-brand-ice hover:bg-brand-ice hover:text-brand-blue"
            >
              <Link href="/login">
                <LogIn aria-hidden />
                Đăng nhập
              </Link>
            </Button>
          )}
        </div>

        {/* Mobile Actions */}
        <div className="flex items-center gap-1 md:hidden">
          {isAuthenticated && user && (
            <UserAccountMenu tone="navy" showAdminLink showHomeLink={pathname !== "/"} />
          )}
          <button
            type="button"
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-md text-white transition-colors hover:bg-white/10"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Mở menu điều hướng"
            aria-expanded={mobileMenuOpen}
          >
            <Menu className="size-5" />
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer (DTHU Kit Sheet) */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent
          side="right"
          className="border-brand-ice/20 bg-brand-blue-dark p-0 text-brand-white"
        >
          <SheetHeader className="border-brand-ice/20 px-4 py-4">
            <SheetTitle className="text-brand-white">Cổng Công tác Xã hội</SheetTitle>
            <SheetDescription className="text-brand-ice">
              Trường Đại học Đồng Tháp
            </SheetDescription>
          </SheetHeader>

          <nav aria-label="Điều hướng di động" className="flex flex-1 flex-col gap-1 p-3 text-control">
            {PORTAL_NAV_LINKS.map((item) => {
              const active = item.match(pathname)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMobile}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-md px-3.5 py-2.5 no-underline transition-colors focus-visible:outline-white",
                    active
                      ? "bg-brand-blue font-semibold text-brand-white shadow-[inset_3px_0_0_var(--brand-sky)]"
                      : "text-brand-white/95 hover:bg-brand-blue hover:text-brand-white",
                  )}
                >
                  {item.href === "/" ? <Home className="size-4" aria-hidden /> : <CalendarDays className="size-4" aria-hidden />}
                  {item.label}
                </Link>
              )
            })}
            {isAuthenticated && (
              <Link
                href="/profile"
                onClick={closeMobile}
                className="flex min-h-11 items-center gap-2.5 rounded-md px-3.5 py-2.5 text-brand-white/95 no-underline transition-colors hover:bg-brand-blue hover:text-brand-white focus-visible:outline-white"
              >
                <User className="size-4" aria-hidden />
                Hồ sơ & Sổ cái CTXH
              </Link>
            )}
          </nav>

          <Separator className="bg-brand-ice/20" />

          <div className="flex flex-col gap-2 p-4">
            {isAuthenticated && user ? (
              <>
                {canAccessAdmin && (
                  <Button
                    asChild
                    size="sm"
                    className="w-full border-brand-sky-hover bg-brand-sky-hover text-brand-white hover:bg-brand-blue"
                  >
                    <Link href="/admin" onClick={closeMobile}>
                      <Shield aria-hidden />
                      Trang quản trị
                    </Link>
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    closeMobile()
                    void logout()
                  }}
                  className="w-full border-brand-ice/35 bg-transparent text-brand-white hover:bg-brand-blue hover:text-brand-white"
                >
                  <LogOut aria-hidden />
                  Đăng xuất
                </Button>
              </>
            ) : (
              <Button
                asChild
                size="sm"
                className="w-full border-brand-red bg-brand-red text-brand-white hover:border-brand-red-hover hover:bg-brand-red-hover"
              >
                <Link href="/login" onClick={closeMobile}>
                  <LogIn aria-hidden />
                  Đăng nhập tài khoản
                </Link>
              </Button>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </header>
  )
})
