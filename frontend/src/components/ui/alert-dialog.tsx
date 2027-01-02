"use client"

// @dthu/ui 0.2.0 · alert-dialog
import * as React from "react"
import { AlertDialog as AlertDialogPrimitive } from "radix-ui"
import { LoaderCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { buttonVariants, Button } from "@/components/ui/button"
import { useUiConfig } from "@/lib/ui-config"

export const AlertDialog = AlertDialogPrimitive.Root
export const AlertDialogTrigger = AlertDialogPrimitive.Trigger

export function AlertDialogContent({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Content>) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Overlay className="fixed inset-0 z-overlay bg-[rgba(16,28,44,0.48)] anim-fade" />
      <AlertDialogPrimitive.Content
        data-slot="alert-dialog-content"
        className={cn(
          "anim-pop fixed top-1/2 left-1/2 z-overlay grid w-full max-w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2 gap-0 rounded-lg bg-background p-0 text-foreground shadow-[0_3px_12px_#101c2c1a,0_1px_3px_#101c2c12] outline-none sm:max-w-[26rem]",
          className,
        )}
        {...props}
      />
    </AlertDialogPrimitive.Portal>
  )
}

export function AlertDialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1 px-[18px] pt-4 pb-3 text-left", className)} {...props} />
}

export function AlertDialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-col-reverse flex-wrap gap-2 rounded-b-lg border-t border-border bg-secondary px-[18px] py-2.5 sm:flex-row sm:items-center sm:justify-end",
        className,
      )}
      {...props}
    />
  )
}

export function AlertDialogTitle({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      className={cn("text-emph leading-tight font-bold text-foreground", className)}
      {...props}
    />
  )
}

export function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      className={cn("text-body leading-normal text-muted-foreground", className)}
      {...props}
    />
  )
}

export function AlertDialogAction({
  className,
  variant,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Action> & { variant?: "default" | "destructive" }) {
  return <AlertDialogPrimitive.Action className={cn(buttonVariants({ variant }), className)} {...props} />
}

export function AlertDialogCancel({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
  return <AlertDialogPrimitive.Cancel className={cn(buttonVariants({ variant: "outline" }), className)} {...props} />
}

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description?: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  variant?: "default" | "destructive"
  loading?: boolean
  onConfirm: () => void | Promise<unknown>
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = "default",
  loading,
  onConfirm,
}: ConfirmDialogProps) {
  const { labels } = useUiConfig()
  const [pending, setPending] = React.useState(false)
  const busy = loading || pending

  async function handleConfirm(e: React.MouseEvent) {
    e.preventDefault()
    try {
      const r = onConfirm()
      if (r && typeof (r as Promise<unknown>).then === "function") {
        setPending(true)
        await r
      }
      onOpenChange(false)
    } catch {
      // Keep dialog open on failure
    } finally {
      setPending(false)
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(o) => {
        if (!busy) onOpenChange(o)
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          ) : (
            <AlertDialogDescription className="sr-only">
              {typeof title === "string" ? title : labels.confirmAction}
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{cancelLabel ?? labels.cancel}</AlertDialogCancel>
          <Button
            variant={variant === "destructive" ? "destructive" : "default"}
            disabled={busy}
            aria-busy={busy || undefined}
            onClick={handleConfirm}
          >
            {busy && <LoaderCircle className="animate-spin" />}
            {confirmLabel ?? labels.confirmAction}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
