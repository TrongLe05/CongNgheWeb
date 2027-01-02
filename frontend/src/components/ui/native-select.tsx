"use client"

// @dthu/ui 0.2.0 · native-select
import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { useUiConfig } from "@/lib/ui-config"

export interface NativeSelectProps extends Omit<React.ComponentProps<"select">, "size"> {
  /** Kích cỡ ô chọn: default (36px) hoặc sm (30px). */
  size?: "default" | "sm"
}

export function NativeSelect({ className, size: sizeProp, children, ...props }: NativeSelectProps) {
  const ui = useUiConfig()
  const size = sizeProp ?? (ui.size === "sm" ? "sm" : "default")
  return (
    <div data-slot="native-select-wrapper" className="relative flex w-full min-w-0">
      <select
        data-slot="native-select"
        data-size={size}
        className={cn(
          "w-full min-w-0 appearance-none coarse:text-base rounded-md border border-input bg-background py-0 pr-9 pl-[11px] text-control text-foreground transition-[border-color,box-shadow] duration-[120ms] outline-none hover:border-muted-foreground focus-visible:border-primary focus-visible:shadow-focus-field disabled:cursor-not-allowed disabled:bg-secondary disabled:text-subtle-foreground aria-invalid:border-destructive data-[size=default]:h-9 data-[size=sm]:h-[30px] data-[size=sm]:text-small",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-subtle-foreground"
      />
    </div>
  )
}

export function NativeSelectOption(props: React.ComponentProps<"option">) {
  return <option data-slot="native-select-option" {...props} />
}

export function NativeSelectOptGroup(props: React.ComponentProps<"optgroup">) {
  return <optgroup data-slot="native-select-optgroup" {...props} />
}
