"use client"

import * as React from "react"
import { activityService } from "@/services/activity-service"
import { cn } from "@/lib/utils"

interface CachedSignedUrl {
  url: string
  expiresAtMs: number
}

const signedUrlCache = new Map<string, CachedSignedUrl>()
const pendingRequests = new Map<string, Promise<string | null>>()

function isDirectUrl(path: string): boolean {
  return /^(https?:\/\/|data:|blob:|\/)/i.test(path)
}

async function resolveSignedUrl(path: string): Promise<string | null> {
  const clean = path.trim()
  if (!clean) return null
  if (isDirectUrl(clean)) return clean

  const now = Date.now()
  const cached = signedUrlCache.get(clean)
  if (cached && cached.expiresAtMs > now) {
    return cached.url
  }

  const inflight = pendingRequests.get(clean)
  if (inflight) return inflight

  const promise = activityService
    .getSignedUrl(clean)
    .then((res) => {
      const ttlMs = Math.max(30, (res.expiresInSeconds ?? 300) - 30) * 1000
      signedUrlCache.set(clean, {
        url: res.signedUrl,
        expiresAtMs: Date.now() + ttlMs,
      })
      return res.signedUrl
    })
    .catch(() => null)
    .finally(() => {
      pendingRequests.delete(clean)
    })

  pendingRequests.set(clean, promise)
  return promise
}

export interface SignedImageProps {
  path: string | null | undefined
  alt: string
  className?: string
  fallback?: React.ReactNode
}

export function SignedImage({ path, alt, className, fallback = null }: SignedImageProps) {
  const trimmed = path?.trim() ?? ""
  const direct = trimmed !== "" && isDirectUrl(trimmed)

  const [fetched, setFetched] = React.useState<{
    forPath: string
    url: string | null
    failed: boolean
  } | null>(null)

  React.useEffect(() => {
    if (!trimmed || direct) return

    let cancelled = false
    void resolveSignedUrl(trimmed).then((url) => {
      if (cancelled) return
      setFetched({ forPath: trimmed, url, failed: !url })
    })

    return () => {
      cancelled = true
    }
  }, [trimmed, direct])

  if (!trimmed) {
    return <>{fallback}</>
  }

  const resolvedUrl = direct
    ? trimmed
    : fetched?.forPath === trimmed
      ? fetched.url
      : null

  const isFailed = fetched?.forPath === trimmed && fetched.failed

  if (isFailed) {
    return <>{fallback}</>
  }

  if (!resolvedUrl) {
    return <div className={cn("h-full w-full animate-pulse bg-muted", className)} aria-hidden="true" />
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolvedUrl}
      alt={alt}
      className={className}
      onError={() => setFetched({ forPath: trimmed, url: null, failed: true })}
    />
  )
}
