"use client"

import * as React from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"

export interface ActivityCoverPlaceholderProps {
  categoryName?: string | null
  className?: string
}

/**
 * Institutional flat-color placeholder cover (ZERO gradients) when an activity has no cover image.
 * Keeps card media height uniform across grids and carousels.
 */
export const ActivityCoverPlaceholder = React.memo(function ActivityCoverPlaceholder({
  categoryName,
  className,
}: ActivityCoverPlaceholderProps) {
  return (
    <div
      className={cn(
        "relative flex h-40 w-full flex-col items-center justify-center gap-2.5 overflow-hidden bg-brand-ice px-4 text-center select-none",
        className,
      )}
    >
      {/* Flat architectural grid lines (ZERO gradients) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full text-brand-blue/[0.08]"
        viewBox="0 0 360 160"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <path
          d="M60 0V160M120 0V160M180 0V160M240 0V160M300 0V160M0 40H360M0 80H360M0 120H360"
          stroke="currentColor"
          strokeWidth="1"
        />
        <circle cx="320" cy="24" r="56" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="36" cy="140" r="44" stroke="currentColor" strokeWidth="1.5" />
      </svg>

      <div className="relative flex size-14 items-center justify-center rounded-full border border-brand-blue/15 bg-brand-white p-1.5 shadow-sm">
        <Image
          src="/logokonen.png"
          alt=""
          aria-hidden="true"
          width={44}
          height={44}
          className="size-10 object-contain"
        />
      </div>

      <span className="relative max-w-full truncate rounded-full bg-brand-white px-3 py-0.5 text-caption font-semibold text-brand-blue shadow-xs">
        {categoryName?.trim() || "Hoạt động CTXH · DTHU"}
      </span>
    </div>
  )
})
