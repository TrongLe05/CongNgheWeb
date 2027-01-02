import * as React from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export interface BreadcrumbItem {
  label: string
  href?: string
}

export function PageBreadcrumb({
  items,
  className,
}: {
  items: BreadcrumbItem[]
  className?: string
}) {
  if (items.length === 0) return null
  return (
    <nav aria-label="Điều hướng phân cấp" className={cn("text-small text-muted-foreground", className)}>
      <ol className="m-0 flex flex-wrap items-center gap-1.5 list-none p-0">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1
          return (
            <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
              {idx > 0 && <ChevronRight className="size-3.5 shrink-0 text-subtle-foreground" aria-hidden />}
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="inline-flex min-h-8 items-center rounded px-1 text-muted-foreground no-underline transition-colors hover:text-primary hover:underline"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={cn("inline-flex min-h-8 items-center px-1", isLast && "font-semibold text-foreground")}
                >
                  {item.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
