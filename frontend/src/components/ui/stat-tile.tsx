"use client"

// @dthu/ui 0.2.0 · stat-tile
import * as React from "react"
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react"
import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"
import { useUiConfig } from "@/lib/ui-config"

export interface StatTileProps extends Omit<React.ComponentProps<"div">, "title"> {
  label: React.ReactNode
  value: React.ReactNode
  delta?: number
  deltaText?: React.ReactNode
  deltaLabel?: React.ReactNode
  goodDirection?: "up" | "down"
  icon?: React.ReactNode
  sparkline?: React.ReactNode
  loading?: boolean
}

export const StatTile = React.memo(function StatTile({
  label,
  value,
  delta,
  deltaText,
  deltaLabel,
  goodDirection = "up",
  icon,
  sparkline,
  loading = false,
  className,
  ...props
}: StatTileProps) {
  const { locale, labels } = useUiConfig()
  const dir = delta === undefined || delta === 0 ? "flat" : delta > 0 ? "up" : "down"
  const tone = dir === "flat" ? "text-muted-foreground" : dir === goodDirection ? "text-success" : "text-destructive"
  const Arrow = dir === "up" ? ArrowUpRight : dir === "down" ? ArrowDownRight : Minus
  const text =
    deltaText ??
    (delta === undefined
      ? null
      : `${delta > 0 ? "+" : ""}${delta.toLocaleString(locale, { maximumFractionDigits: 1 })}%`)

  return (
    <div
      data-slot="stat-tile"
      aria-busy={loading || undefined}
      className={cn(
        "flex min-w-0 flex-col items-start rounded-xl border border-[color-mix(in_srgb,var(--border)_67%,var(--card))] bg-card px-4 pt-[15px] pb-3.5 text-card-foreground shadow-[0_1px_2px_#0b2e4a0d,0_4px_16px_#0b2e4a0f]",
        className,
      )}
      {...props}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div className="text-label font-semibold text-[color-mix(in_srgb,var(--subtle-foreground)_70%,var(--muted-foreground))]">
          {label}
        </div>
        {icon && (
          <div
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-primary [&_svg]:size-4"
          >
            {icon}
          </div>
        )}
      </div>
      {loading ? (
        <Skeleton className="mt-1.5 h-8 w-24" />
      ) : (
        <div className="mt-1.5 text-display leading-[1.05] font-bold tracking-[-0.035em] tabular-nums">
          {value}
        </div>
      )}
      <div className="mt-[3px] flex w-full items-end justify-between gap-3">
        {loading ? (
          <Skeleton className="h-4 w-28" />
        ) : text !== null ? (
          <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-label">
            <span className={cn("inline-flex items-center gap-0.5 font-medium", tone)}>
              <Arrow aria-hidden className="size-3.5" />
              <span className="sr-only">{`${dir === "up" ? labels.trendUp : dir === "down" ? labels.trendDown : labels.trendFlat} `}</span>
              {text}
            </span>
            {deltaLabel && <span className="text-muted-foreground">{deltaLabel}</span>}
          </div>
        ) : (
          <span />
        )}
        {sparkline && !loading && <div className="shrink-0">{sparkline}</div>}
      </div>
    </div>
  )
})
