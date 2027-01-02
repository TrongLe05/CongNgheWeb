"use client"

// @dthu/ui 0.2.0 · block-shell (flat solid colors, zero gradients)
import * as React from "react"
import { ChevronDown, ChevronRight, MessageSquareText, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { useMediaQuery } from "@/lib/use-media-query"

export interface ShellNavChild {
  id: string
  label: string
  href?: string
}
export interface ShellNavItem {
  id: string
  label: string
  icon: React.ReactNode
  section?: string
  href?: string
  items?: ShellNavChild[]
}
export interface ShellShortcut {
  id: string
  label: string
  icon: React.ReactNode
  badge?: number
  href?: string
}
export interface ShellTab {
  id: string
  label: string
  icon?: React.ReactNode
  closable?: boolean
  iconOnly?: boolean
}
export interface ShellUser {
  name: string
  username: string
  initials: string
}

export interface AppShellProps {
  brand?: React.ReactNode
  brandWide?: React.ReactNode
  nav: ShellNavItem[]
  activeNav?: string
  activeNavItem?: string
  onNavChange?: (id: string) => void
  onNavItemSelect?: (parentId: string, childId: string) => void
  menuExpanded?: boolean
  onMenuExpandedChange?: (expanded: boolean) => void
  onShortcutSelect?: (id: string) => void
  shortcuts?: ShellShortcut[]
  toolbar?: React.ReactNode
  userMenu?: React.ReactNode
  railBottom?: React.ReactNode
  user: ShellUser
  tabs?: ShellTab[]
  activeTab?: string
  onTabChange?: (id: string) => void
  onTabClose?: (id: string) => void
  searchPlaceholder?: string
  chatPanel?: (api: { close: () => void }) => React.ReactNode
  chatLabel?: string
  children: React.ReactNode
  className?: string
}

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")

export const MenuLeftIcon = React.memo(function MenuLeftIcon({
  open = false,
  className,
}: {
  open?: boolean
  className?: string
}) {
  const bar =
    "absolute left-0 h-0.5 rounded-sm bg-current transition-[transform,width,opacity] duration-[280ms] ease-[cubic-bezier(0.4,0,0.2,1)]"
  return (
    <span aria-hidden className={cn("group/bars relative block h-3.5 w-[18px]", className)}>
      <span className={cn(bar, "top-0 w-full", open && "top-1.5 rotate-45")} />
      <span className={cn(bar, "top-1.5 w-[72%] group-hover/bars:w-full", open && "opacity-0")} />
      <span className={cn(bar, "top-3 w-1/2 group-hover/bars:w-full", open && "top-1.5 w-full -rotate-45")} />
    </span>
  )
})

export function ShellIconButton({
  label,
  badge,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { label: string; badge?: number }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-flex h-14 w-11 shrink-0 cursor-pointer items-center justify-center bg-transparent p-0 text-primary transition-colors hover:bg-primary/[0.06] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary max-[576px]:w-9 [&_svg]:size-[22px]",
        className,
      )}
      {...props}
    >
      {children}
      {badge ? (
        <span className="absolute top-2.5 right-1.5 min-w-[17px] rounded-full bg-destructive px-[5px] py-0.5 text-center text-micro leading-none font-semibold text-white max-[576px]:right-0.5">
          {badge}
        </span>
      ) : null}
    </button>
  )
}

export function AppShell({
  brand,
  brandWide,
  nav,
  activeNav,
  activeNavItem,
  onNavChange,
  onNavItemSelect,
  menuExpanded = false,
  onMenuExpandedChange,
  onShortcutSelect,
  shortcuts = [],
  toolbar,
  userMenu,
  railBottom,
  user,
  tabs = [],
  activeTab,
  onTabChange,
  onTabClose,
  searchPlaceholder = "Tìm chức năng",
  chatPanel,
  chatLabel = "Tin nhắn nội bộ",
  children,
  className,
}: AppShellProps) {
  const [chatOpen, setChatOpen] = React.useState(false)
  const isDesktop = useMediaQuery("(min-width: 993px)", true)
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const deferredQuery = React.useDeferredValue(query)
  const [open, setOpen] = React.useState<Set<string>>(() => new Set())
  const [closedActive, setClosedActive] = React.useState<Set<string>>(() => new Set())
  const searchRef = React.useRef<HTMLInputElement>(null)
  const focusSearch = React.useRef(false)

  const effectiveDrawerOpen = !isDesktop && drawerOpen
  const expanded = isDesktop ? menuExpanded : true
  React.useEffect(() => {
    if (expanded && focusSearch.current) {
      focusSearch.current = false
      searchRef.current?.focus()
    }
  }, [expanded])

  const q = fold(deferredQuery.trim())
  const view = React.useMemo(
    () =>
      nav.map((n) => {
        if (!q) return { n, show: true, children: n.items }
        const self = fold(n.label).includes(q)
        const kids = n.items?.filter((c) => self || fold(c.label).includes(q))
        return { n, show: self || (kids?.length ?? 0) > 0, children: kids }
      }),
    [nav, q],
  )

  const closeDrawer = React.useCallback(() => {
    if (!isDesktop) setDrawerOpen(false)
  }, [isDesktop])

  const toggle = React.useCallback(
    (id: string) => {
      if (id === activeNav) {
        setClosedActive((s) => {
          const x = new Set(s)
          if (x.has(id)) x.delete(id)
          else x.add(id)
          return x
        })
        return
      }
      setOpen((s) => {
        const x = new Set(s)
        if (x.has(id)) x.delete(id)
        else x.add(id)
        return x
      })
    },
    [activeNav],
  )

  const bar =
    "relative flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg bg-transparent px-2.5 py-2 text-left text-control leading-[1.35] font-medium text-sidebar-foreground transition-colors"
  const iconCls = "shrink-0 text-sidebar-foreground/90 transition-colors [&_svg]:size-[18px]"

  const expandedList = (
    <ul className="m-0 list-none p-0 px-2.5 pb-2.5">
      {view
        .filter((v) => v.show)
        .map(({ n, children: navChildren }, i, arr) => {
          const isOpen = !!q || open.has(n.id) || (n.id === activeNav && !closedActive.has(n.id))
          const active = n.id === activeNav
          const showSection = n.section && (i === 0 || arr[i - 1]!.n.section !== n.section)
          return (
            <React.Fragment key={n.id}>
              {showSection && (
                <li className="flex items-center gap-2 px-2.5 pt-4 pb-1.5 text-tiny font-semibold tracking-[0.06em] text-sidebar-foreground/85 uppercase after:h-px after:flex-1 after:bg-sidebar-border after:content-['']">
                  <span>{n.section}</span>
                </li>
              )}
              <li>
                {n.items?.length ? (
                  <div data-state={isOpen ? "open" : "closed"}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      title={n.label}
                      onClick={() => toggle(n.id)}
                      className={cn(
                        bar,
                        "my-px hover:bg-white/[0.08] hover:text-white",
                        isOpen && "text-white",
                        (isOpen || active) && "[&_.ic]:text-white",
                      )}
                    >
                      <span className={cn(iconCls, "ic")}>{n.icon}</span>
                      <span className="min-w-0 flex-1 truncate">{n.label}</span>
                      <ChevronRight
                        className={cn("size-4 shrink-0 opacity-80 transition-transform duration-150", isOpen && "rotate-90")}
                        aria-hidden
                      />
                    </button>
                    {isOpen && (
                      <ul className="m-0 list-none pt-0.5 pr-0 pb-1.5 pl-7">
                        {navChildren?.map((c) => {
                          const on = c.id === activeNavItem
                          return (
                            <li key={c.id}>
                              <a
                                href={c.href ?? `#${c.id}`}
                                aria-current={on ? "page" : undefined}
                                onClick={
                                  onNavItemSelect
                                    ? (e) => {
                                        e.preventDefault()
                                        onNavItemSelect(n.id, c.id)
                                        closeDrawer()
                                      }
                                    : undefined
                                }
                                className={cn(
                                  "my-0.5 flex min-h-9 w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-small leading-[1.35] text-sidebar-foreground/90 no-underline hover:bg-white/[0.08] hover:text-white",
                                  on && "bg-sidebar-accent font-semibold text-sidebar-accent-foreground hover:bg-sidebar-accent",
                                )}
                              >
                                <span className="min-w-0 flex-1 truncate">{c.label}</span>
                              </a>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                ) : (
                  <a
                    href={n.href ?? `#${n.id}`}
                    title={n.label}
                    aria-current={active ? "page" : undefined}
                    onClick={
                      onNavChange
                        ? (e) => {
                            e.preventDefault()
                            onNavChange(n.id)
                            closeDrawer()
                          }
                        : undefined
                    }
                    className={cn(
                      bar,
                      "my-px no-underline hover:bg-white/[0.07] hover:text-white [&:hover_.ic]:text-white",
                      active &&
                        "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent [&_.ic]:text-sidebar-accent-foreground",
                    )}
                  >
                    <span className={cn(iconCls, "ic")}>{n.icon}</span>
                    <span className="min-w-0 flex-1 truncate">{n.label}</span>
                  </a>
                )}
              </li>
            </React.Fragment>
          )
        })}
    </ul>
  )

  const railBtn =
    "relative mx-[11px] my-0.5 flex h-11 w-12 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-transparent p-0 text-sidebar-foreground/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sidebar-ring [&_svg]:size-[19px] no-underline"
  const collapsedList = (
    <ul className="m-0 list-none p-0 pt-1 pb-2.5">
      {nav.map((n) => {
        const active = n.id === activeNav
        const cls = cn(
          railBtn,
          active && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        )
        return (
          <li key={n.id} className="relative">
            {active && (
              <span aria-hidden className="absolute top-[13px] bottom-[13px] left-0 w-[3px] rounded-r-[3px] bg-sidebar-ring" />
            )}
            {n.items?.length ? (
              <HoverCard openDelay={80} closeDelay={120}>
                <HoverCardTrigger asChild>
                  <button type="button" aria-label={n.label} aria-expanded="false" className={cls}>
                    {n.icon}
                  </button>
                </HoverCardTrigger>
                <HoverCardContent
                  side="right"
                  align="start"
                  sideOffset={0}
                  className="max-h-[calc(100vh-24px)] w-auto max-w-[280px] min-w-56 overflow-y-auto rounded-[14px] border border-white/[0.14] bg-sidebar p-2 text-sidebar-foreground shadow-[0_18px_44px_rgba(0,0,0,0.42)]"
                >
                  <div className="mb-1.5 border-b border-white/[0.12] px-3 pt-1.5 pb-2.5 text-caption leading-[1.3] font-bold tracking-[0.1em] text-white uppercase">
                    {n.label}
                  </div>
                  <ul className="m-0 list-none p-0">
                    {n.items.map((c) => (
                      <li key={c.id} className="[&+li]:mt-0.5">
                        <a
                          href={c.href ?? `#${c.id}`}
                          aria-current={c.id === activeNavItem ? "page" : undefined}
                          onClick={
                            onNavItemSelect
                              ? (e) => {
                                  e.preventDefault()
                                  onNavItemSelect(n.id, c.id)
                                }
                              : undefined
                          }
                          className={cn(
                            "flex h-[34px] items-center rounded-lg px-3 text-control text-sidebar-foreground/90 no-underline transition-colors hover:bg-white/[0.08] hover:text-white",
                            c.id === activeNavItem && "bg-sidebar-accent text-sidebar-accent-foreground",
                          )}
                        >
                          <span className="min-w-0 flex-1 truncate">{c.label}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </HoverCardContent>
              </HoverCard>
            ) : (
              <a
                href={n.href ?? `#${n.id}`}
                aria-label={n.label}
                title={n.label}
                aria-current={active ? "page" : undefined}
                onClick={
                  onNavChange
                    ? (e) => {
                        e.preventDefault()
                        onNavChange(n.id)
                      }
                    : undefined
                }
                className={cls}
              >
                {n.icon}
              </a>
            )}
          </li>
        )
      })}
    </ul>
  )

  const menuBody = (isExpanded: boolean) => (
    <>
      <div
        className={cn(
          "mx-2.5 mt-2.5 mb-2 flex h-9 shrink-0 items-center gap-2 rounded-lg bg-white/[0.09] px-2.5 text-small text-sidebar-foreground/90 focus-within:bg-white/[0.14] focus-within:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.45)]",
          !isExpanded && "cursor-pointer justify-center p-0",
        )}
        onClick={
          !isExpanded
            ? () => {
                focusSearch.current = true
                onMenuExpandedChange?.(true)
              }
            : undefined
        }
      >
        <Search className="size-4 shrink-0" aria-hidden />
        {isExpanded ? (
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label="Tìm chức năng trong menu"
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sidebar-foreground outline-0 placeholder:text-sidebar-foreground/80"
          />
        ) : (
          <span className="sr-only">Tìm chức năng</span>
        )}
        {isExpanded && query && (
          <button
            type="button"
            aria-label="Xóa tìm kiếm"
            onClick={() => setQuery("")}
            className="inline-flex size-7 cursor-pointer items-center justify-center rounded hover:bg-white/15"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <nav
        aria-label="Chức năng"
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-color:transparent_transparent] [scrollbar-width:thin] hover:[scrollbar-color:rgba(255,255,255,0.22)_transparent]"
      >
        {isExpanded ? expandedList : collapsedList}
        {isExpanded && q && view.every((v) => !v.show) && (
          <p className="px-5 py-4 text-small text-sidebar-foreground/90">Không có chức năng phù hợp</p>
        )}
      </nav>
      <div className="shrink-0 border-t border-sidebar-border p-1.5">
        {railBottom ?? (
          <div className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5", !isExpanded && "justify-center p-1.5")}>
            <span
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-caption font-bold text-white"
              aria-hidden
            >
              {user.initials}
            </span>
            {isExpanded && (
              <span className="min-w-0 truncate text-small leading-tight font-medium text-white">
                {user.name}
                <small className="block text-caption font-normal text-sidebar-foreground/85">{user.username}</small>
              </span>
            )}
          </div>
        )}
      </div>
    </>
  )

  const accountButton = (
    <button
      type="button"
      aria-label="Tài khoản"
      className="relative inline-flex h-14 w-auto cursor-pointer items-center justify-center border-0 bg-transparent px-2.5 text-primary transition-colors hover:bg-primary/[0.06] max-[576px]:px-1"
    >
      <span className="flex items-center gap-2 text-left">
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-success text-xs leading-3 font-medium text-success-foreground">
          {user.initials}
        </span>
        <span className="hidden flex-col justify-center leading-tight min-[1200px]:flex">
          <span className="flex items-center gap-[3px] text-small font-semibold whitespace-nowrap text-primary">
            {user.name}
            <ChevronDown className="size-3.5 text-subtle-foreground" aria-hidden />
          </span>
          <span className="text-tiny whitespace-nowrap text-subtle-foreground">{user.username}</span>
        </span>
      </span>
    </button>
  )

  const tabCount = tabs.length
  return (
    <div className={cn("flex h-dvh min-h-0 flex-col bg-frame text-foreground", className)}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:inline-flex focus:min-h-10 focus:items-center focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-control focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        Bỏ qua đến nội dung chính
      </a>
      <header className="relative z-chrome-top flex h-14 shrink-0 items-center justify-between border-b border-border bg-card pr-3 shadow-[0_10px_10px_-10px_rgba(33,35,38,0.1)] max-[576px]:pr-1">
        <div className="flex h-full min-w-0 items-center max-[992px]:flex-1">
          <button
            type="button"
            aria-label={isDesktop ? (menuExpanded ? "Thu gọn menu" : "Mở rộng menu") : "Mở menu"}
            aria-expanded={isDesktop ? menuExpanded : effectiveDrawerOpen}
            onClick={() => (isDesktop ? onMenuExpandedChange?.(!menuExpanded) : setDrawerOpen(true))}
            className="order-2 inline-flex h-full w-[54px] shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-primary hover:text-accent-foreground max-[992px]:order-[-1] max-[992px]:w-auto max-[992px]:pr-2.5 max-[992px]:pl-3.5"
          >
            <MenuLeftIcon open={isDesktop && menuExpanded} />
          </button>
          <div
            className={cn(
              "order-1 flex h-full shrink-0 items-center justify-center overflow-hidden px-3 transition-[width] duration-[240ms] ease-in-out max-[992px]:w-auto max-[992px]:min-w-0 max-[992px]:justify-start max-[992px]:px-2 max-[576px]:px-1",
              menuExpanded && isDesktop ? "w-64 justify-start" : "w-[70px]",
            )}
          >
            {menuExpanded && isDesktop ? (brandWide ?? brand) : brand}
          </div>
          <nav aria-label="Lối tắt" className="order-3 ml-2 flex items-center gap-0.5 max-[992px]:hidden">
            {shortcuts.map((s) => (
              <a
                key={s.id}
                href={s.href ?? `#${s.id}`}
                aria-label={s.label}
                title={s.label}
                onClick={
                  onShortcutSelect
                    ? (e) => {
                        e.preventDefault()
                        onShortcutSelect(s.id)
                      }
                    : undefined
                }
                className="group/sc relative flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-body leading-[1.4] font-medium whitespace-nowrap text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-primary max-[1199px]:px-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              >
                <span className="opacity-75 group-hover/sc:opacity-100 [&_svg]:size-[17px] max-[1199px]:[&_svg]:size-[19px]">
                  {s.icon}
                </span>
                <span className="max-[1199px]:hidden">{s.label}</span>
                {s.badge ? (
                  <span className="ml-px min-w-[17px] rounded-full bg-destructive px-[5px] py-px text-center text-micro leading-normal font-semibold text-white">
                    {s.badge}
                  </span>
                ) : null}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex h-full min-w-0 items-center text-primary">
          {tabCount > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  title={`${tabCount} tab đang mở`}
                  aria-label={`${tabCount} tab đang mở`}
                  className="relative hidden h-14 w-10 cursor-pointer items-center justify-center bg-transparent p-0 text-primary hover:bg-primary/[0.06] max-[992px]:inline-flex max-[768px]:w-9"
                >
                  <span className="flex size-[22px] items-center justify-center rounded-md border-[1.75px] border-current bg-primary/[0.04] text-caption leading-none font-bold tracking-[-0.2px] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                    {tabCount}
                  </span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64 p-1">
                <ul role="list" className="m-0 list-none p-0">
                  {tabs.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => onTabChange?.(t.id)}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-left text-body hover:bg-accent",
                          t.id === activeTab && "font-semibold text-primary",
                        )}
                      >
                        <span className="[&_svg]:size-3.5">{t.icon}</span>
                        <span className="min-w-0 flex-1 truncate">{t.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </PopoverContent>
            </Popover>
          )}
          {toolbar}
          <span className="mx-1 h-[22px] w-px shrink-0 bg-border max-[576px]:hidden" aria-hidden />
          {userMenu ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>{accountButton}</DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {userMenu}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            accountButton
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {isDesktop && (
          <aside
            aria-label="Menu chức năng"
            className={cn(
              "z-chrome flex shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-[240ms] ease-in-out",
              menuExpanded ? "w-64" : "w-[70px]",
            )}
          >
            {menuBody(menuExpanded)}
          </aside>
        )}
        {!isDesktop && (
          <Sheet open={effectiveDrawerOpen} onOpenChange={setDrawerOpen}>
            <SheetContent
              side="left"
              aria-label="Menu chức năng"
              hideClose
              className="top-14 h-[calc(100dvh-3.5rem)] w-64 max-w-[85vw] gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground shadow-[10px_0_34px_rgba(11,46,74,0.34)] sm:max-w-64"
            >
              <SheetTitle className="sr-only">Menu chức năng</SheetTitle>
              <SheetDescription className="sr-only">Danh sách chức năng của hệ thống</SheetDescription>
              {menuBody(true)}
            </SheetContent>
          </Sheet>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {tabs.length > 0 && (
            <div
              role="tablist"
              aria-label="Các trang đang mở"
              className="flex h-10 shrink-0 items-center gap-1 border-b border-border bg-muted pr-1.5 pl-1 max-[992px]:hidden"
            >
              <div className="flex h-full min-w-0 flex-1 items-end overflow-x-auto overflow-y-hidden px-2 pt-[5px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {tabs.map((t, i) => {
                  const on = t.id === activeTab
                  const prevOn = tabs[i - 1]?.id === activeTab
                  return (
                    <div
                      key={t.id}
                      role="tab"
                      aria-selected={on}
                      aria-label={t.iconOnly ? t.label : undefined}
                      tabIndex={0}
                      onClick={() => onTabChange?.(t.id)}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onTabChange?.(t.id)}
                      className={cn(
                        "group/tab relative flex h-full cursor-pointer items-center gap-1.5 rounded-t-lg text-small leading-none text-muted-foreground transition-colors select-none hover:bg-card/70 hover:text-foreground",
                        t.iconOnly
                          ? "w-10 min-w-0 flex-none justify-center p-0"
                          : "max-w-[220px] min-w-[116px] flex-[0_1_200px] pr-1.5 pl-3",
                        i > 0 &&
                          !on &&
                          "before:absolute before:top-1/2 before:left-0 before:-mt-[7px] before:h-3.5 before:w-px before:bg-border-strong before:content-[''] hover:before:opacity-0 [&:hover+div]:before:opacity-0",
                        prevOn && !on && "before:opacity-0",
                        on &&
                          "z-[1] -mb-px border border-b-0 border-border bg-frame font-semibold text-primary hover:bg-frame hover:text-primary",
                      )}
                    >
                      {t.icon && (
                        <span
                          className={cn(
                            "inline-flex w-4 shrink-0 items-center justify-center text-sm leading-none [&_svg]:size-4",
                            on ? "opacity-100" : "opacity-85",
                          )}
                        >
                          {t.icon}
                        </span>
                      )}
                      {!t.iconOnly && <span className="min-w-0 flex-1 truncate">{t.label}</span>}
                      {t.closable && (
                        <button
                          type="button"
                          aria-label={`Đóng ${t.label}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            onTabClose?.(t.id)
                          }}
                          className={cn(
                            "grid size-6 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-inherit transition-[opacity,background-color] hover:bg-foreground/10 focus-visible:opacity-100 group-hover/tab:opacity-100",
                            on ? "opacity-100" : "opacity-0",
                          )}
                        >
                          <X className="size-3.5" aria-hidden />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          <main id="main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 py-4 outline-none lg:px-6">{children}</main>
        </div>
      </div>

      {chatPanel && (
        <>
          <button
            type="button"
            aria-label="Mở tin nhắn"
            aria-expanded={chatOpen}
            title={chatLabel}
            onClick={() => setChatOpen(true)}
            className="fixed right-4 bottom-6 z-fixed grid size-[54px] cursor-pointer touch-none place-items-center rounded-full border-0 bg-primary text-white shadow-[0_4px_20px_rgba(0,86,140,0.45)] transition-[transform,background,box-shadow] duration-[180ms] select-none hover:scale-[1.08] hover:bg-accent-foreground active:scale-95 max-[576px]:bottom-4"
          >
            <MessageSquareText className="size-[22px]" aria-hidden />
          </button>
          <Sheet open={chatOpen} onOpenChange={setChatOpen}>
            <SheetContent
              side="right"
              hideClose
              aria-label={chatLabel}
              overlayClassName="bg-[rgba(16,28,44,0.25)] backdrop-blur-[2px]"
              className="w-[min(100%,400px)] p-0 sm:max-w-[400px]"
            >
              <SheetTitle className="sr-only">{chatLabel}</SheetTitle>
              <SheetDescription className="sr-only">Danh sách cuộc trò chuyện nội bộ</SheetDescription>
              {chatPanel({ close: () => setChatOpen(false) })}
            </SheetContent>
          </Sheet>
        </>
      )}
    </div>
  )
}
