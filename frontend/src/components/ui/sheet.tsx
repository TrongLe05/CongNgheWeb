"use client"

// @dthu/ui 0.2.0 · sheet
import * as React from "react"
import { Dialog as SheetPrimitive } from "radix-ui"
import { X } from "lucide-react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { useUiConfig } from "@/lib/ui-config"

export const Sheet = SheetPrimitive.Root
export const SheetTrigger = SheetPrimitive.Trigger
export const SheetClose = SheetPrimitive.Close

const sheetVariants = cva("anim-slide fixed z-overlay flex flex-col gap-0 overflow-y-auto bg-background p-0 text-body text-foreground outline-none", {
  variants: {
    side: {
      right: "anim-slide-right inset-y-0 right-0 h-full w-[min(100%,400px)] border-l border-border shadow-[-12px_0_40px_#101c2c29]",
      left: "anim-slide-left inset-y-0 left-0 h-full w-[min(100%,300px)] border-r border-border shadow-[12px_0_40px_#101c2c29]",
      top: "anim-slide-top inset-x-0 top-0 max-h-[85dvh] border-b border-border shadow-[0_12px_40px_#101c2c29]",
      bottom: "anim-slide-bottom inset-x-0 bottom-0 max-h-[88dvh] rounded-t-2xl shadow-[0_-8px_24px_#101c2c29]",
    },
  },
  defaultVariants: { side: "right" },
})

export function SheetContent({
  className,
  side,
  children,
  overlayClassName,
  hideClose,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> &
  VariantProps<typeof sheetVariants> & { overlayClassName?: string; hideClose?: boolean }) {
  const { labels } = useUiConfig()
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay className={cn("fixed inset-0 z-overlay anim-fade bg-[rgba(16,28,44,0.35)]", overlayClassName)} />
      <SheetPrimitive.Content className={cn(sheetVariants({ side }), className)} {...props}>
        {children}
        {!hideClose && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            className="absolute top-3 right-3 inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-current/80 transition-colors duration-[120ms] outline-none hover:bg-muted/60 hover:text-current focus-visible:shadow-focus"
          >
            <X className="size-4" aria-hidden />
            <span className="sr-only">{labels.close}</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  )
}
export function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="sheet-header" className={cn("flex min-h-[53px] flex-col justify-center gap-0.5 border-b border-sidebar-border px-4 py-3", className)} {...props} />
}
export function SheetTitle({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return <SheetPrimitive.Title className={cn("text-lead leading-tight font-bold", className)} {...props} />
}
export function SheetDescription({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return <SheetPrimitive.Description className={cn("text-small leading-relaxed text-muted-foreground", className)} {...props} />
}
