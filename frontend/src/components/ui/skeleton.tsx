// @dthu/ui 0.2.0 · skeleton
import * as React from "react"
import { cn } from "@/lib/utils"

/** Khung chờ DTHU Kit. */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-[3px] bg-muted motion-reduce:animate-none", className)}
      {...props}
    />
  )
}
