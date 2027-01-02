// @dthu/ui 0.2.0 · block-shell (page-chrome)
import * as React from "react"
import { cn } from "@/lib/utils"

export interface PageHeadProps extends Omit<React.ComponentProps<"div">, "title"> {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  leading?: React.ReactNode
  as?: "h1" | "h2"
}

export function PageHead({
  title,
  description,
  actions,
  leading,
  as = "h1",
  className,
  ...props
}: PageHeadProps) {
  const Heading = as
  return (
    <div
      data-slot="page-head"
      className={cn(
        "flex flex-none flex-col gap-2 rounded-lg border border-border bg-card px-4 py-3.5 shadow-sm",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {leading}
          <div className="min-w-0">
            <Heading
              className={cn(
                "m-0 break-words leading-snug font-bold text-foreground",
                as === "h1" ? "text-heading" : "text-title",
              )}
            >
              {title}
            </Heading>
            {description && (
              <p className="m-0 mt-1 text-small leading-relaxed text-muted-foreground">{description}</p>
            )}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}

const controlBase =
  "inline-flex h-10 coarse:h-11 flex-none cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card text-control font-semibold whitespace-nowrap text-muted-foreground outline-none transition-colors hover:border-border-strong hover:text-foreground focus-visible:border-primary focus-visible:shadow-focus-field [&>svg]:size-4 [&>svg]:flex-none"

export interface FilterToggleProps extends React.ComponentProps<"button"> {
  pressed?: boolean
}

export function FilterToggle({ pressed, className, type = "button", ...props }: FilterToggleProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={cn(
        controlBase,
        "px-3",
        pressed &&
          "border-[color-mix(in_srgb,var(--primary)_22%,var(--card))] bg-accent text-primary hover:border-primary hover:text-primary",
        className,
      )}
      {...props}
    />
  )
}

export interface FilterButtonProps extends Omit<React.ComponentProps<"button">, "value"> {
  label?: React.ReactNode
  value?: React.ReactNode
}

export function FilterButton({ label, value, className, children, type = "button", ...props }: FilterButtonProps) {
  return (
    <button type={type} className={cn(controlBase, "px-[11px]", className)} {...props}>
      {children ?? (
        <>
          {label && <span>{label}:</span>}
          {value !== undefined && <b className="font-bold text-foreground">{value}</b>}
          <i className="text-micro opacity-60 not-italic">▾</i>
        </>
      )}
    </button>
  )
}

export interface FilterFieldProps extends React.ComponentProps<"div"> {
  label: React.ReactNode
}

export function FilterField({ label, className, children, ...props }: FilterFieldProps) {
  return (
    <div
      className={cn(
        "relative flex h-9 min-w-0 items-center rounded-md border border-border bg-card transition-colors hover:border-border-strong focus-within:border-primary focus-within:shadow-focus-field",
        className,
      )}
      {...props}
    >
      <span className="flex-none pl-2.5 text-caption font-semibold whitespace-nowrap text-muted-foreground after:content-[':']">
        {label}
      </span>
      {children}
    </div>
  )
}
