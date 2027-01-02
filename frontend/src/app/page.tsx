import { PortalFooter } from "@/components/layout/portal-footer"
import { PortalHeader } from "@/components/layout/portal-header"
import {
  LandingActivities,
  LandingAnnouncement,
  LandingCtaBand,
  LandingHero,
  LandingMetrics,
  LandingProcess,
  LandingRegulationsFaq,
  LandingRoles,
} from "@/components/landing"
import { ScrollTop } from "@/components/ui/scroll-top"

/**
 * Institutional Landing Page (Server Component shell + isolated Client Islands).
 * Palette: Official DTHU 5-color brand system (#2356A7, #FFFFFF, #DB2927, #DAE4F4, #107EC2) — flat solid, ZERO gradients.
 */
export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-brand-white text-foreground">
      <PortalHeader />
      <LandingAnnouncement />

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <LandingHero />
        <LandingMetrics />
        <LandingProcess />
        <LandingActivities />
        <LandingRoles />
        <LandingRegulationsFaq />
        <LandingCtaBand />
      </main>

      <PortalFooter />
      <ScrollTop />
    </div>
  )
}
