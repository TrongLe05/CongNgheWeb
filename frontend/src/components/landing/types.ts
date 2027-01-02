export type LandingActivityCategory = "environment" | "community" | "support"

export interface LandingActivityPreview {
  id: string
  title: string
  category: LandingActivityCategory
  categoryLabel: string
  days: string
  location: string
  schedule: string
  unit: string
  status: string
}

export interface LandingMetric {
  id: string
  value: string
  unit: string
  label: string
  detail: string
  accent: "red" | "blue" | "sky"
}

export interface LandingProcessStep {
  id: string
  stepNumber: string
  label: string
  shortDescription: string
  detail: string
  checklist: readonly string[]
  badge: string
}

export interface LandingRoleFeature {
  id: string
  audience: string
  subtitle: string
  accent: "blue" | "sky" | "red"
  highlights: readonly string[]
  ctaLabel: string
  ctaHref: string
}

export interface LandingRegulationItem {
  term: string
  description: string
}

export interface LandingFaqItem {
  id: string
  question: string
  answer: string
}
