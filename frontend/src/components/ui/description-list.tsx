// @dthu/ui 0.2.0 · description-list
import * as React from "react"
import { cn } from "@/lib/utils"

export interface DescriptionListProps extends React.ComponentProps<"dl"> {
  columns?: 1 | 2 | 3
  layout?: "stacked" | "inline"
  divided?: boolean
}

const colClass = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3" } as const

export function DescriptionList({
  columns = 2,
  layout = "stacked",
  divided = false,
  className,
  ...props
}: DescriptionListProps) {
  return (
    <dl
      data-slot="description-list"
      data-layout={layout}
      data-divided={divided || undefined}
      className={cn("group/dl grid grid-cols-1 gap-x-8 gap-y-4 text-body", colClass[columns], className)}
      {...props}
    />
  )
}

export interface DescriptionItemProps extends Omit<React.ComponentProps<"div">, "title"> {
  term: React.ReactNode
  span?: boolean
}

export function DescriptionItem({ term, span = false, className, children, ...props }: DescriptionItemProps) {
  return (
    <div
      data-slot="description-item"
      className={cn(
        "min-w-0 group-data-[divided]/dl:border-b group-data-[divided]/dl:pb-4",
        "group-data-[layout=inline]/dl:flex group-data-[layout=inline]/dl:items-baseline group-data-[layout=inline]/dl:gap-4",
        span && "sm:col-span-full",
        className,
      )}
      {...props}
    >
      <dt className="text-muted-foreground group-data-[layout=inline]/dl:w-36 group-data-[layout=inline]/dl:shrink-0">
        {term}
      </dt>
      <dd className="mt-0.5 min-w-0 font-medium break-words group-data-[layout=inline]/dl:mt-0">
        {children ?? <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  )
}
