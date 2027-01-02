"use client"

// @dthu/ui 0.2.0 · scroll-top
import * as React from "react"
import { ArrowUp } from "lucide-react"
import { cn } from "@/lib/utils"
import { useUiConfig } from "@/lib/ui-config"

export interface ScrollTopProps extends Omit<React.ComponentProps<"button">, "onClick"> {
  target?: HTMLElement | null
  threshold?: number
  position?: "fixed" | "absolute"
}

export function ScrollTop({ target, threshold = 240, position = "fixed", className, ...props }: ScrollTopProps) {
  const { labels } = useUiConfig()
  const [visible, setVisible] = React.useState(false)

  React.useEffect(() => {
    const el: HTMLElement | Window = target ?? window
    const read = () => setVisible((target ? target.scrollTop : window.scrollY) > threshold)
    read()
    el.addEventListener("scroll", read, { passive: true })
    return () => el.removeEventListener("scroll", read)
  }, [target, threshold])

  if (!visible) return null
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  const behavior: ScrollBehavior = reduce ? "auto" : "smooth"

  return (
    <button
      type="button"
      data-slot="scroll-top"
      aria-label={labels.scrollTop}
      onClick={() => (target ? target.scrollTo({ top: 0, behavior }) : window.scrollTo({ top: 0, behavior }))}
      className={cn(
        "z-fixed inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg outline-none hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&_svg]:size-5",
        position === "fixed" ? "fixed right-4 bottom-4 sm:right-6 sm:bottom-6" : "absolute right-4 bottom-4",
        className,
      )}
      {...props}
    >
      <ArrowUp aria-hidden />
    </button>
  )
}
