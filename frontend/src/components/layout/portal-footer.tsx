"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { FacultyFooter } from "@/components/blocks/faculty"

export const PortalFooter = React.memo(function PortalFooter() {
  const router = useRouter()

  const handleNavigate = React.useCallback(
    (href: string) => {
      router.push(href)
    },
    [router],
  )

  return <FacultyFooter onNavigate={handleNavigate} />
})
