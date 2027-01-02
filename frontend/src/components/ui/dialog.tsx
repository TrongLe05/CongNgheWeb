"use client"

// @dthu/ui 0.2.0 · dialog
import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useUiConfig } from "@/lib/ui-config"

export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close

const BODY =
  "[&>:not([data-slot=dialog-header],[data-slot=dialog-footer],[data-slot=dialog-close])]:px-[18px] [&>:not([data-slot=dialog-header],[data-slot=dialog-footer],[data-slot=dialog-close])]:py-4"

export function DialogContent({ className, children, ...props }: React.ComponentProps<typeof DialogPrimitive.Content>) {
  const flush = /(^|\s)p-0(\s|$)/.test(className ?? "")
  const { labels } = useUiConfig()
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-overlay bg-[rgba(16,28,44,0.48)] anim-fade" />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "anim-pop fixed top-1/2 left-1/2 z-overlay grid max-h-[calc(100dvh-1.5rem)] w-full max-w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2 gap-0 overflow-y-auto rounded-lg bg-background p-0 text-foreground shadow-[0_3px_12px_#101c2c1a,0_1px_3px_#101c2c12] outline-none sm:max-h-[calc(100dvh-5rem)] sm:max-w-[34rem]",
          !flush && BODY,
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          data-slot="dialog-close"
          className="absolute top-2.5 right-3.5 inline-flex size-[30px] cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 outline-none hover:bg-secondary hover:text-foreground focus-visible:bg-secondary focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-4" />
          <span className="sr-only">{labels.close}</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

export function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-px border-b border-border py-2.5 pr-[54px] pl-[18px]", className)}
      {...props}
    />
  )
}

export function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse flex-wrap gap-2 rounded-b-lg border-t border-border bg-secondary px-[18px] py-2.5 sm:flex-row sm:items-center sm:justify-end",
        className,
      )}
      {...props}
    />
  )
}

export function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-emph leading-tight font-bold text-foreground", className)}
      {...props}
    />
  )
}

export function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-xs leading-[1.3] text-subtle-foreground", className)}
      {...props}
    />
  )
}
