// @dthu/ui 0.2.0 · sparkline
import * as React from "react"
import { cn } from "@/lib/utils"

export interface SparklineProps extends Omit<React.ComponentProps<"svg">, "children" | "values"> {
  values: number[]
  variant?: "line" | "area"
  width?: number
  height?: number
  strokeWidth?: number
  showLastPoint?: boolean
  "aria-label"?: string
}

export const Sparkline = React.memo(function Sparkline({
  values,
  variant = "line",
  width = 100,
  height = 32,
  strokeWidth = 2,
  showLastPoint = true,
  className,
  "aria-label": ariaLabel,
  ...props
}: SparklineProps) {
  const pad = strokeWidth + 1
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const step = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0
  const points = values.map(
    (v, i) => [pad + i * step, height - pad - ((v - min) / span) * (height - pad * 2)] as const,
  )
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ")
  const last = points[points.length - 1]
  const first = points[0]
  const area = first && last ? `${line} L${last[0].toFixed(2)} ${height} L${first[0].toFixed(2)} ${height} Z` : ""

  return (
    <svg
      data-slot="sparkline"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      className={cn("h-8 w-24 overflow-visible text-primary", className)}
      {...props}
    >
      {values.length > 1 && variant === "area" && (
        <path d={area} fill="currentColor" fillOpacity={0.15} stroke="none" />
      )}
      {values.length > 1 && (
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {showLastPoint && last && (
        <circle cx={last[0]} cy={last[1]} r={strokeWidth + 0.5} fill="currentColor" vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  )
})
