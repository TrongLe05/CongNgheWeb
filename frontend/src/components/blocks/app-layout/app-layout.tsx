"use client"

// @dthu/ui 0.2.0 · block-app-layout
import * as React from "react"
import { House } from "lucide-react"
import { AppShell, type AppShellProps } from "@/components/blocks/shell"

export interface AppLayoutLeaf {
  label: string
  to: string
}
export interface AppLayoutGroup {
  id: string
  label: string
  icon: React.ReactNode
  section?: string
  items: AppLayoutLeaf[]
}
export interface AppLayoutShortcut {
  to: string
  label: string
  icon: React.ReactNode
  badge?: number
}

type PassedToShell =
  | "brand"
  | "brandWide"
  | "toolbar"
  | "userMenu"
  | "railBottom"
  | "user"
  | "searchPlaceholder"
  | "chatPanel"
  | "chatLabel"
  | "className"

export interface AppLayoutProps extends Pick<AppShellProps, PassedToShell> {
  nav: AppLayoutGroup[]
  route: string
  onNavigate: (to: string) => void
  href?: (to: string) => string
  shortcuts?: AppLayoutShortcut[]
  homeRoute?: string
  homeIcon?: React.ReactNode
  isKnown?: (route: string) => boolean
  routeTitle?: (route: string) => string | undefined
  defaultMenuExpanded?: boolean
  children: React.ReactNode
}

export function AppLayout({
  nav,
  route,
  onNavigate,
  href = (to) => to,
  shortcuts = [],
  homeRoute = "/",
  homeIcon = <House />,
  isKnown,
  routeTitle,
  defaultMenuExpanded = false,
  children,
  ...shell
}: AppLayoutProps) {
  const [menuExpanded, setMenuExpanded] = React.useState(defaultMenuExpanded)
  const [openedTabs, setOpenedTabs] = React.useState<string[]>([homeRoute])
  const groups = React.useMemo(() => nav.filter((g) => g.items.length > 0), [nav])
  const items = React.useMemo(() => groups.flatMap((g) => g.items), [groups])
  const known = isKnown ? isKnown(route) : items.some((i) => i.to === route)

  const tabs = React.useMemo(
    () => (known && !openedTabs.includes(route) ? [...openedTabs, route] : openedTabs),
    [openedTabs, route, known],
  )

  const navigateWithTab = React.useCallback(
    (to: string) => {
      const targetKnown = isKnown ? isKnown(to) : items.some((i) => i.to === to)
      if (targetKnown) {
        setOpenedTabs((prev) => (prev.includes(to) ? prev : [...prev, to]))
      }
      onNavigate(to)
    },
    [isKnown, items, onNavigate],
  )

  const groupOf = React.useCallback(
    (to: string) => groups.find((g) => g.items.some((i) => i.to === to || (i.to !== homeRoute && to.startsWith(`${i.to}/`)))),
    [groups, homeRoute],
  )

  const titleOf = React.useCallback(
    (to: string) => items.find((i) => i.to === to)?.label ?? routeTitle?.(to) ?? to,
    [items, routeTitle],
  )

  const closeTab = React.useCallback(
    (to: string) => {
      const next = tabs.filter((t) => t !== to)
      setOpenedTabs(next.length ? next : [homeRoute])
      if (to === route) onNavigate(next[next.length - 1] ?? homeRoute)
    },
    [tabs, route, onNavigate, homeRoute],
  )

  const shellNav = React.useMemo(
    () =>
      groups.map((g) =>
        g.items.length === 1
          ? { id: g.id, label: g.label, icon: g.icon, section: g.section, href: href(g.items[0]!.to) }
          : {
              id: g.id,
              label: g.label,
              icon: g.icon,
              section: g.section,
              items: g.items.map((i) => ({ id: i.to, label: i.label, href: href(i.to) })),
            },
      ),
    [groups, href],
  )

  const shellShortcuts = React.useMemo(
    () => shortcuts.map((s) => ({ id: s.to, label: s.label, icon: s.icon, badge: s.badge, href: href(s.to) })),
    [shortcuts, href],
  )

  const shellTabs = React.useMemo(
    () =>
      tabs.map((t) => ({
        id: t,
        label: titleOf(t),
        icon: t === homeRoute ? homeIcon : groupOf(t)?.icon,
        iconOnly: t === homeRoute,
        closable: t !== homeRoute,
      })),
    [tabs, titleOf, homeRoute, homeIcon, groupOf],
  )

  const handleNavChange = React.useCallback(
    (id: string) => {
      const g = groups.find((x) => x.id === id)
      if (g) navigateWithTab(g.items[0]!.to)
    },
    [groups, navigateWithTab],
  )

  const handleNavItemSelect = React.useCallback(
    (_parentId: string, to: string) => {
      navigateWithTab(to)
    },
    [navigateWithTab],
  )

  return (
    <AppShell
      {...shell}
      shortcuts={shellShortcuts}
      onShortcutSelect={navigateWithTab}
      nav={shellNav}
      menuExpanded={menuExpanded}
      onMenuExpandedChange={setMenuExpanded}
      activeNav={groupOf(route)?.id}
      activeNavItem={route}
      onNavChange={handleNavChange}
      onNavItemSelect={handleNavItemSelect}
      tabs={shellTabs}
      activeTab={route}
      onTabChange={navigateWithTab}
      onTabClose={closeTab}
    >
      <div className="min-h-0 flex-1">{children}</div>
    </AppShell>
  )
}
