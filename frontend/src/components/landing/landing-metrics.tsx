import * as React from "react"
import { Award, ClipboardCheck, MapPin, ShieldCheck } from "lucide-react"
import { LANDING_METRICS } from "./landing-data"
import type { LandingMetric } from "./types"

function getMetricAccent(accent: LandingMetric["accent"]) {
  switch (accent) {
    case "red":
      return {
        iconBg: "bg-brand-red/10 text-brand-red",
        value: "text-brand-red",
        icon: <Award className="size-5" aria-hidden />,
      }
    case "sky":
      return {
        iconBg: "bg-brand-ice text-brand-sky",
        value: "text-brand-blue",
        icon: <MapPin className="size-5" aria-hidden />,
      }
    default:
      return {
        iconBg: "bg-brand-ice text-brand-blue",
        value: "text-brand-blue",
        icon: <ClipboardCheck className="size-5" aria-hidden />,
      }
  }
}

/** Server Component: Institutional KPI Strip on flat #DAE4F4/50 brand surface. */
export function LandingMetrics() {
  return (
    <section
      aria-label="Chỉ số tiêu chuẩn Công tác xã hội DTHU"
      className="border-b border-brand-blue/15 bg-brand-ice/50"
    >
      <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6 lg:py-10">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LANDING_METRICS.map((metric) => {
            const style = getMetricAccent(metric.accent)
            return (
              <div
                key={metric.id}
                className="flex flex-col justify-between rounded-xl border border-brand-blue/15 bg-brand-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className={`text-heading font-extrabold tabular-nums ${style.value}`}>
                        {metric.value}
                      </span>
                      <span className="text-small font-semibold text-brand-blue">{metric.unit}</span>
                    </div>
                    <p className="m-0 mt-2 text-control font-bold text-foreground">{metric.label}</p>
                  </div>
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${style.iconBg}`}>
                    {metric.id === "digital-ledger" ? <ShieldCheck className="size-5" aria-hidden /> : style.icon}
                  </span>
                </div>
                <p className="m-0 mt-2.5 text-small leading-relaxed text-muted-foreground [text-wrap:pretty]">
                  {metric.detail}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
