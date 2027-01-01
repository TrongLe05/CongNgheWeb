"use client"

// @dthu/ui 0.2.0 · progress (flat solid colors, NO gradients)
import * as React from "react"
import { Progress as ProgressPrimitive } from "radix-ui"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const indicatorVariants = cva("h-full transition-[width] duration-300", {
  variants: {
    tone: {
      primary: "bg-primary",
      success: "bg-success",
      destructive: "bg-destructive",
      warning: "bg-warning",
      muted: "bg-subtle-foreground",
    },
  },
  defaultVariants: { tone: "primary" },
})

export function Progress({
  className,
  value,
  tone,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root> & VariantProps<typeof indicatorVariants>) {
  return (
    <ProgressPrimitive.Root
      className={cn("relative h-2 w-full overflow-hidden rounded-full bg-muted", className)}
      value={value}
      {...props}
    >
      <ProgressPrimitive.Indicator
        className={indicatorVariants({ tone })}
        style={{ width: `${value ?? 0}%` }}
      />
    </ProgressPrimitive.Root>
  )
}
