"use client"

// Adapted from @dthu/ui 0.2.0 · block-dashboard/stat-card (flat solid colors, NO gradients)
import * as React from "react"
import { cn } from "@/lib/utils"

export interface StatCardProps {
  label: string
  value: React.ReactNode
  /** Unit shown next to the value, e.g. "ngày" or "SV". */
  unit?: string
  description?: React.ReactNode
  icon?: React.ReactNode
  /** Highlighted card uses accent tint (flat solid, no gradient). */
  tone?: "default" | "primary" | "success" | "warning" | "destructive"
  onClick?: () => void
  className?: string
}

const VALUE_TONES: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "text-foreground",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
}

const CARD_TONES: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "border-border bg-card",
  primary: "border-primary/25 bg-accent/60",
  success: "border-success/25 bg-card",
  warning: "border-warning/30 bg-card",
  destructive: "border-destructive/30 bg-card",
}

export function StatCard({
  label,
  value,
  unit,
  description,
  icon,
  tone = "default",
  onClick,
  className,
}: StatCardProps) {
  const interactive = Boolean(onClick)
  const Comp = interactive ? "button" : "div"

  return (
    <Comp
      type={interactive ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "flex w-full flex-col items-start rounded-xl border px-4 py-3.5 text-left shadow-sm transition-colors",
        CARD_TONES[tone],
        interactive &&
          "cursor-pointer hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-label font-semibold text-subtle-foreground">
          {label}
        </span>
        {icon && (
          <span className="text-muted-foreground [&>svg]:size-4" aria-hidden>
            {icon}
          </span>
        )}
      </div>
      <span
        className={cn(
          "mt-1.5 text-[28px] leading-tight font-bold tracking-tight tabular-nums",
          VALUE_TONES[tone],
        )}
      >
        {value}
        {unit ? (
          <small className="ml-1 text-small font-medium tracking-normal text-subtle-foreground">
            {unit}
          </small>
        ) : null}
      </span>
      {description ? (
        <span className="mt-1 max-w-full truncate text-caption text-subtle-foreground">
          {description}
        </span>
      ) : null}
    </Comp>
  )
}
