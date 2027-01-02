"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, CheckCircle2, Compass } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Stepper, type StepperStep } from "@/components/ui/stepper"
import { LANDING_PROCESS_STEPS } from "./landing-data"

export const LandingProcess = React.memo(function LandingProcess() {
  const { isAuthenticated } = useAuth()
  const [activeStep, setActiveStep] = React.useState(0)

  const steps = React.useMemo<StepperStep[]>(
    () =>
      LANDING_PROCESS_STEPS.map((step, index) => ({
        id: step.id,
        label: step.label,
        description: step.shortDescription,
        content: (
          <div className="flex flex-col justify-between gap-5 rounded-xl border border-brand-blue/20 bg-brand-ice/55 p-5 lg:flex-row lg:items-center lg:p-6">
            <div className="space-y-3">
              <span className="inline-flex items-center rounded-full border border-brand-sky/40 bg-brand-white px-3 py-0.5 text-label font-semibold text-brand-blue">
                {step.badge}
              </span>
              <h3 className="m-0 text-title font-bold text-brand-blue">{step.label}</h3>
              <p className="m-0 max-w-[62ch] text-body leading-relaxed text-foreground">{step.detail}</p>
              <ul className="m-0 grid list-none gap-1.5 p-0 text-small text-foreground sm:grid-cols-2">
                {step.checklist.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-blue" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {index > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  className="border-brand-blue/35 bg-brand-white text-brand-blue hover:border-brand-blue hover:bg-brand-ice"
                  onClick={() => setActiveStep((s) => Math.max(0, s - 1))}
                >
                  Bước trước
                </Button>
              )}
              {index < LANDING_PROCESS_STEPS.length - 1 ? (
                <Button
                  type="button"
                  className="border-brand-blue bg-brand-blue text-brand-white hover:border-brand-blue-dark hover:bg-brand-blue-dark"
                  onClick={() => setActiveStep((s) => Math.min(LANDING_PROCESS_STEPS.length - 1, s + 1))}
                >
                  Bước tiếp theo
                  <ArrowRight aria-hidden />
                </Button>
              ) : (
                <Button
                  asChild
                  className="border-brand-red bg-brand-red text-brand-white hover:border-brand-red-hover hover:bg-brand-red-hover"
                >
                  <Link href={isAuthenticated ? "/activities" : "/login"}>
                    {isAuthenticated ? "Xem hoạt động ngay" : "Đăng nhập bắt đầu"}
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        ),
      })),
    [isAuthenticated],
  )

  return (
    <section id="quy-trinh" aria-labelledby="process-heading" className="bg-brand-white">
      <div className="mx-auto max-w-[1240px] space-y-6 px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-ice px-3 py-0.5 text-caption font-semibold text-brand-blue">
              <Compass className="size-3.5" aria-hidden />
              Quy trình khép kín
            </span>
            <h2 id="process-heading" className="m-0 text-heading font-bold tracking-tight text-brand-blue">
              Quy trình tham gia Công tác xã hội
            </h2>
            <p className="m-0 text-body leading-relaxed text-muted-foreground">
              4 bước đơn giản từ đăng ký trực tuyến đến ghi nhận tự động vào Sổ cái CTXH của sinh viên.
            </p>
          </div>
        </div>

        <Card className="border-brand-blue/15 bg-brand-white">
          <CardContent className="pt-6">
            <Stepper
              steps={steps}
              activeStep={activeStep}
              onStepChange={setActiveStep}
              clickable
              aria-label="Quy trình 4 bước tham gia hoạt động CTXH"
            />
          </CardContent>
        </Card>
      </div>
    </section>
  )
})
