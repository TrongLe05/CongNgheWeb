"use client"

// @dthu/ui 0.2.0 · accordion
import * as React from "react"
import { Accordion as AccordionPrimitive } from "radix-ui"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

export function Accordion(props: React.ComponentProps<typeof AccordionPrimitive.Root>) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />
}

export function AccordionItem({ className, ...props }: React.ComponentProps<typeof AccordionPrimitive.Item>) {
  return <AccordionPrimitive.Item data-slot="accordion-item" className={cn("border-b last:border-b-0", className)} {...props} />
}

export function AccordionTrigger({
  className,
  children,
  icon,
  ...props
}: React.ComponentProps<typeof AccordionPrimitive.Trigger> & { icon?: React.ReactNode }) {
  return (
    <AccordionPrimitive.Header className="flex">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          "group/trigger flex min-h-11 flex-1 cursor-pointer items-center justify-between gap-3 rounded-sm py-3 text-left text-control font-semibold outline-none transition-colors hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&[data-state=open]>svg:last-child]:rotate-180",
          className,
        )}
        {...props}
      >
        {children}
        {icon ?? (
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none" />
        )}
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  )
}

export function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content
      forceMount
      data-slot="accordion-content"
      className="group/content grid grid-rows-[0fr] text-control transition-[grid-template-rows] duration-200 motion-reduce:transition-none data-[state=open]:grid-rows-[1fr] [&[hidden]]:grid"
      {...props}
    >
      <div className="overflow-hidden group-data-[state=closed]/content:invisible">
        <div className={cn("pb-4 text-muted-foreground", className)}>{children}</div>
      </div>
    </AccordionPrimitive.Content>
  )
}
