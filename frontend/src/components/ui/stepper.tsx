"use client"

// @dthu/ui 0.2.0 · stepper
import * as React from "react"
import { Check, X } from "lucide-react"
import { cn } from "@/lib/utils"

export type StepStatus = "complete" | "current" | "upcoming" | "error"

export interface StepperStep {
  id: string
  label: React.ReactNode
  description?: React.ReactNode
  status?: StepStatus
  disabled?: boolean
  content?: React.ReactNode
}

export interface StepperProps extends Omit<React.ComponentProps<"div">, "onChange"> {
  steps: StepperStep[]
  activeStep: number
  onStepChange?: (index: number) => void
  orientation?: "horizontal" | "vertical"
  clickable?: boolean
  "aria-label"?: string
}

function statusOf(step: StepperStep, index: number, active: number): StepStatus {
  return step.status ?? (index < active ? "complete" : index === active ? "current" : "upcoming")
}

function Marker({ status, index }: { status: StepStatus; index: number }) {
  return (
    <span
      data-slot="stepper-marker"
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-body font-semibold transition-colors",
        status === "complete" && "border-primary bg-primary text-primary-foreground",
        status === "current" && "border-primary bg-background text-primary",
        status === "upcoming" && "border-input bg-background text-muted-foreground",
        status === "error" && "border-destructive bg-destructive text-destructive-foreground",
      )}
    >
      {status === "complete" ? <Check aria-hidden className="size-4" /> : status === "error" ? <X aria-hidden className="size-4" /> : index + 1}
    </span>
  )
}

export function Stepper({
  steps,
  activeStep,
  onStepChange,
  orientation = "horizontal",
  clickable = false,
  className,
  ...props
}: StepperProps) {
  const vertical = orientation === "vertical"
  const current = steps[activeStep]
  return (
    <div data-slot="stepper" data-orientation={orientation} className={cn("w-full", className)} {...props}>
      <ol className={cn("m-0 flex list-none p-0", vertical ? "flex-col" : "items-start")}>
        {steps.map((step, i) => {
          const status = statusOf(step, i, activeStep)
          const last = i === steps.length - 1
          const canClick = clickable && !step.disabled && !!onStepChange
          const inner = (
            <>
              <Marker status={status} index={i} />
              <span className={cn("flex min-w-0 flex-col text-left", !vertical && status !== "current" && "hidden sm:flex")}>
                <span
                  className={cn(
                    "truncate text-control font-semibold",
                    status === "upcoming" && "text-muted-foreground",
                    status === "error" && "text-destructive",
                  )}
                >
                  {step.label}
                </span>
                {step.description ? (
                  <span className={cn("text-xs text-muted-foreground", !vertical && "hidden sm:block")}>
                    {step.description}
                  </span>
                ) : null}
              </span>
            </>
          )
          const itemClass =
            "flex items-center gap-3 rounded-md p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          return (
            <li
              key={step.id}
              data-slot="stepper-step"
              data-status={status}
              aria-current={status === "current" ? "step" : undefined}
              className={cn(
                vertical ? "relative flex flex-col" : "flex min-w-0 items-center",
                !vertical && !last && (status === "current" ? "flex-[2_1_0%] sm:flex-1" : "flex-1"),
                !vertical && last && "flex-none",
              )}
            >
              <div className={cn(!vertical && "flex w-full items-center gap-2", vertical && "flex flex-col")}>
                {canClick ? (
                  <button
                    type="button"
                    onClick={() => onStepChange?.(i)}
                    className={cn(itemClass, "min-h-11 min-w-11 cursor-pointer hover:bg-accent")}
                  >
                    {inner}
                  </button>
                ) : (
                  <div className={cn(itemClass, step.disabled && "opacity-50")} aria-disabled={step.disabled || undefined}>
                    {inner}
                  </div>
                )}
                {!vertical && !last ? (
                  <span
                    aria-hidden
                    className={cn("h-0.5 min-w-3 flex-1 rounded-full", status === "complete" ? "bg-primary" : "bg-border")}
                  />
                ) : null}
              </div>
              {vertical ? (
                <div
                  className={cn(
                    "ml-[1.125rem] flex gap-4 border-l-2 pl-6",
                    last ? "border-transparent" : status === "complete" ? "border-primary" : "border-border",
                  )}
                >
                  <div className={cn("min-w-0 flex-1", i === activeStep && step.content ? "py-3" : "min-h-4")}>
                    {i === activeStep ? step.content : null}
                  </div>
                </div>
              ) : null}
            </li>
          )
        })}
      </ol>
      {!vertical && current?.content ? (
        <div data-slot="stepper-content" className="mt-5">
          {current.content}
        </div>
      ) : null}
    </div>
  )
}
