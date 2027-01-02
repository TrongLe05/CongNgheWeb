// @dthu/ui 0.2.0 · card
import * as React from "react"
import { cn } from "@/lib/utils"

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "flex flex-col rounded-xl border border-[color-mix(in_srgb,var(--border)_67%,var(--card))] bg-card pb-[18px] text-card-foreground shadow-[0_1px_2px_#0b2e4a0d,0_4px_16px_#0b2e4a0f]",
        className,
      )}
      {...props}
    />
  )
}
export function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("flex flex-col gap-1 px-[18px] pt-4", className)} {...props} />
}
export function CardTitle({
  as = "h2",
  className,
  ...props
}: React.ComponentProps<"h2"> & { as?: "h2" | "h3" | "h4" }) {
  const Comp = as
  return (
    <Comp
      data-slot="card-title"
      className={cn("m-0 text-emph leading-snug font-semibold tracking-[-0.01em] text-card-foreground text-balance", className)}
      {...props}
    />
  )
}
export function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="card-description"
      className={cn("text-small leading-relaxed text-muted-foreground", className)}
      {...props}
    />
  )
}
export function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-[18px] pt-3.5", className)} {...props} />
}
export function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-footer" className={cn("flex items-center px-[18px] pt-3.5", className)} {...props} />
}
