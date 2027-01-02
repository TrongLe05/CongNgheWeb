"use client"

// @dthu/ui 0.2.0 · banner
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { CircleAlert, CircleCheck, Info, Megaphone, TriangleAlert, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useUiConfig } from "@/lib/ui-config"

export const bannerVariants = cva("flex w-full items-start gap-3 px-4 py-2.5 text-control", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground",
      info: "bg-accent text-accent-foreground [&>[data-slot=banner-icon]]:text-primary",
      success: "bg-success/15 text-foreground [&>[data-slot=banner-icon]]:text-success",
      warning: "bg-warning/15 text-foreground [&>[data-slot=banner-icon]]:text-warning",
      destructive: "bg-destructive/10 text-foreground [&>[data-slot=banner-icon]]:text-destructive",
    },
  },
  defaultVariants: { variant: "info" },
})

const icons = {
  default: Megaphone,
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  destructive: CircleAlert,
}

export interface BannerProps
  extends Omit<React.ComponentProps<"div">, "title">,
    VariantProps<typeof bannerVariants> {
  variant?: VariantProps<typeof bannerVariants>["variant"]
  title?: React.ReactNode
  icon?: React.ReactNode | null
  action?: React.ReactNode
  dismissible?: boolean
  onDismiss?: () => void
  dismissLabel?: string
}

export function Banner({
  className,
  variant,
  title,
  icon,
  action,
  dismissible,
  onDismiss,
  dismissLabel,
  children,
  ...props
}: BannerProps) {
  const { labels } = useUiConfig()
  const [closed, setClosed] = React.useState(false)
  if (closed) return null
  const Icon = icons[variant ?? "info"]
  return (
    <div role="status" data-slot="banner" className={cn(bannerVariants({ variant }), className)} {...props}>
      {icon === null ? null : (
        <span data-slot="banner-icon" aria-hidden className="mt-0.5 shrink-0 [&_svg]:size-4">
          {icon ?? <Icon />}
        </span>
      )}
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={cn(title && "opacity-90")}>{children}</div>
      </div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
      {dismissible ? (
        <button
          type="button"
          aria-label={dismissLabel ?? labels.dismissBanner}
          onClick={() => {
            setClosed(true)
            onDismiss?.()
          }}
          className="-my-1 -mr-1 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-80 outline-none hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4"
        >
          <X aria-hidden />
        </button>
      ) : null}
    </div>
  )
}
