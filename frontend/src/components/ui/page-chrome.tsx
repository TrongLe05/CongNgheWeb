// @dthu/ui 0.2.0 · block-shell (page-chrome)
import * as React from "react"
import { cn } from "@/lib/utils"

export interface PageHeadProps extends Omit<React.ComponentProps<"header">, "title"> {
  title: React.ReactNode
  /** Short muted line after or below the title. */
  description?: React.ReactNode
  /** Right-aligned actions on the same row. */
  actions?: React.ReactNode
  /** Content before the title, e.g. a back button or icon. */
  leading?: React.ReactNode
}

/** DTHU Kit PageHead: bordered card header with title, description, and right-aligned actions. */
export function PageHead({
  title,
  description,
  actions,
  leading,
  className,
  ...props
}: PageHeadProps) {
  return (
    <header
      data-slot="page-head"
      className={cn(
        "flex flex-none flex-col gap-2 rounded-lg border border-border bg-card px-4 py-3 shadow-sm",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {leading}
          <div className="min-w-0">
            <h1 className="m-0 truncate text-title leading-snug font-bold text-foreground">
              {title}
            </h1>
            {description && (
              <p className="m-0 mt-0.5 text-caption text-subtle-foreground">
                {description}
              </p>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  )
}

const controlBase =
  "inline-flex h-9 flex-none cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card text-small font-semibold whitespace-nowrap text-muted-foreground outline-none transition-colors hover:border-border-strong hover:text-foreground focus-visible:border-primary focus-visible:shadow-focus-field [&>svg]:size-3.5 [&>svg]:flex-none"

export interface FilterToggleProps extends React.ComponentProps<"button"> {
  /** On state (filter applied). */
  pressed?: boolean
}

/** Toggle chip in filter rows (DTHU Kit `FilterToggle`). */
export function FilterToggle({
  pressed,
  className,
  type = "button",
  ...props
}: FilterToggleProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={cn(
        controlBase,
        "px-3",
        pressed &&
          "border-primary/40 bg-accent text-primary hover:border-primary hover:text-primary",
        className,
      )}
      {...props}
    />
  )
}

export interface FilterFieldProps extends React.ComponentProps<"div"> {
  label: React.ReactNode
}

/** Boxed field with inline "Label:" prefix in front of a borderless select/input (DTHU Kit `FilterField`). */
export function FilterField({
  label,
  className,
  children,
  ...props
}: FilterFieldProps) {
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
