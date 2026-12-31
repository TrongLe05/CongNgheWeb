"use client"

import * as React from "react"
import { MapPin, Navigation, AlertTriangle } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export interface MapPickerProps {
  latitude: number
  longitude: number
  radiusMeters: number
  readOnly?: boolean
  heightClassName?: string
  onChange?: (next: { latitude: number; longitude: number; radiusMeters: number }) => void
}

interface GoogleMapsNamespace {
  maps?: {
    Map: new (el: HTMLElement, opts: Record<string, unknown>) => GoogleMapInstance
    Marker: new (opts: Record<string, unknown>) => GoogleMarkerInstance
    Circle: new (opts: Record<string, unknown>) => GoogleCircleInstance
  }
}

interface GoogleMapInstance {
  setCenter: (pos: { lat: number; lng: number }) => void
  addListener: (event: string, handler: (e: { latLng?: { lat: () => number; lng: () => number } }) => void) => {
    remove: () => void
  }
}

interface GoogleMarkerInstance {
  setPosition: (pos: { lat: number; lng: number }) => void
  setMap: (map: GoogleMapInstance | null) => void
}

interface GoogleCircleInstance {
  setCenter: (pos: { lat: number; lng: number }) => void
  setRadius: (radius: number) => void
  setMap: (map: GoogleMapInstance | null) => void
}

const CLEAN_MAP_STYLES = [
  {
    featureType: "poi",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "poi.business",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "transit.station",
    stylers: [{ visibility: "off" }],
  },
]

let googleMapsScriptPromise: Promise<void> | null = null

function loadGoogleMapsScript(apiKey: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve()
  const win = window as unknown as { google?: GoogleMapsNamespace }
  if (win.google?.maps?.Map) return Promise.resolve()
  if (googleMapsScriptPromise) return googleMapsScriptPromise

  googleMapsScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      googleMapsScriptPromise = null
      reject(new Error("Không thể tải Google Maps JavaScript API."))
    }
    document.head.appendChild(script)
  })

  return googleMapsScriptPromise
}

export function MapPicker({
  latitude,
  longitude,
  radiusMeters,
  readOnly = false,
  heightClassName = "h-72",
  onChange,
}: MapPickerProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || ""
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const mapRef = React.useRef<GoogleMapInstance | null>(null)
  const markerRef = React.useRef<GoogleMarkerInstance | null>(null)
  const circleRef = React.useRef<GoogleCircleInstance | null>(null)
  const onChangeRef = React.useRef(onChange)
  const radiusRef = React.useRef(radiusMeters)

  const [mapError, setMapError] = React.useState<string | null>(null)
  const [mapReady, setMapReady] = React.useState(false)

  React.useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  React.useEffect(() => {
    radiusRef.current = radiusMeters
  }, [radiusMeters])

  React.useEffect(() => {
    if (!apiKey) {
      return
    }

    let cancelled = false
    let clickListener: { remove: () => void } | null = null

    loadGoogleMapsScript(apiKey)
      .then(() => {
        if (cancelled || !containerRef.current) return
        const win = window as unknown as { google?: GoogleMapsNamespace }
        const maps = win.google?.maps
        if (!maps) {
          setMapError("Google Maps API không khả dụng.")
          return
        }

        const center = { lat: latitude, lng: longitude }
        const map = new maps.Map(containerRef.current, {
          center,
          zoom: 17,
          styles: CLEAN_MAP_STYLES,
          clickableIcons: false,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: true,
        })

        const marker = new maps.Marker({
          position: center,
          map,
          title: "Địa điểm hoạt động CTXH",
        })

        const circle = new maps.Circle({
          map,
          center,
          radius: Math.max(10, radiusMeters),
          fillColor: "#1d4ed8",
          fillOpacity: 0.16,
          strokeColor: "#1d4ed8",
          strokeOpacity: 0.85,
          strokeWeight: 2,
          clickable: false,
        })

        if (!readOnly) {
          clickListener = map.addListener("click", (event) => {
            if (!event.latLng) return
            const nextLat = Number(event.latLng.lat().toFixed(6))
            const nextLng = Number(event.latLng.lng().toFixed(6))
            marker.setPosition({ lat: nextLat, lng: nextLng })
            circle.setCenter({ lat: nextLat, lng: nextLng })
            onChangeRef.current?.({
              latitude: nextLat,
              longitude: nextLng,
              radiusMeters: radiusRef.current,
            })
          })
        }

        mapRef.current = map
        markerRef.current = marker
        circleRef.current = circle
        setMapError(null)
        setMapReady(true)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setMapError(err instanceof Error ? err.message : "Không thể tải bản đồ Google Maps.")
          setMapReady(false)
        }
      })

    return () => {
      cancelled = true
      clickListener?.remove()
      markerRef.current?.setMap(null)
      circleRef.current?.setMap(null)
      mapRef.current = null
      markerRef.current = null
      circleRef.current = null
    }
    // Initialize once per key/readOnly mode; coordinate & radius updates sync in separate effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, readOnly])

  React.useEffect(() => {
    if (!mapReady || !mapRef.current || !markerRef.current || !circleRef.current) return
    const pos = { lat: latitude, lng: longitude }
    markerRef.current.setPosition(pos)
    circleRef.current.setCenter(pos)
    circleRef.current.setRadius(Math.max(10, radiusMeters))
    mapRef.current.setCenter(pos)
  }, [latitude, longitude, radiusMeters, mapReady])

  const handleManualChange = (field: "latitude" | "longitude" | "radiusMeters", raw: string) => {
    if (readOnly || !onChange) return
    const parsed = Number(raw)
    if (Number.isNaN(parsed)) return
    onChange({
      latitude: field === "latitude" ? parsed : latitude,
      longitude: field === "longitude" ? parsed : longitude,
      radiusMeters: field === "radiusMeters" ? Math.max(1, Math.round(parsed)) : radiusMeters,
    })
  }

  return (
    <div className="space-y-3">
      {!apiKey || mapError ? (
        <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
          {!readOnly && (
            <Alert>
              <AlertTriangle className="size-4" />
              <AlertTitle>
                {mapError ? "Không thể tải bản đồ tương tác" : "Chế độ nhập tọa độ thủ công"}
              </AlertTitle>
              <AlertDescription>
                {mapError
                  ? `${mapError} Bạn vẫn có thể nhập tọa độ GPS và bán kính điểm danh thủ công bên dưới.`
                  : "Bản đồ trực quan chưa được kích hoạt trên môi trường này. Bạn có thể nhập trực tiếp vĩ độ, kinh độ và bán kính điểm danh bên dưới."}
              </AlertDescription>
            </Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 text-small text-muted-foreground">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <MapPin className="size-4 text-primary" />
                Tọa độ GPS: {latitude.toFixed(6)}, {longitude.toFixed(6)}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Navigation className="size-4 text-primary" />
                Bán kính điểm danh: {radiusMeters} m
              </span>
            </div>
            <a
              href={`https://www.google.com/maps?q=${encodeURIComponent(`${latitude},${longitude}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-caption font-medium text-primary hover:underline"
            >
              Mở trên Google Maps
            </a>
          </div>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-lg border border-border bg-muted">
          <div ref={containerRef} className={`w-full ${heightClassName}`} />
          {!readOnly && (
            <p className="border-t border-border bg-card px-3 py-1.5 text-caption text-muted-foreground">
              Nhấp lên bản đồ để chọn tọa độ địa điểm (đã ẩn biểu tượng POI không cần thiết).
            </p>
          )}
        </div>
      )}

      {!readOnly && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="map-lat">Vĩ độ (Latitude)</Label>
            <Input
              id="map-lat"
              type="number"
              step="0.000001"
              min={-90}
              max={90}
              value={latitude}
              onChange={(e) => handleManualChange("latitude", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="map-lng">Kinh độ (Longitude)</Label>
            <Input
              id="map-lng"
              type="number"
              step="0.000001"
              min={-180}
              max={180}
              value={longitude}
              onChange={(e) => handleManualChange("longitude", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="map-radius">Bán kính điểm danh (m)</Label>
            <Input
              id="map-radius"
              type="number"
              min={10}
              max={5000}
              step={10}
              value={radiusMeters}
              onChange={(e) => handleManualChange("radiusMeters", e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  )
}
