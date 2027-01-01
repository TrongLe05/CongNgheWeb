"use client"

import * as React from "react"
import type * as LeafletNS from "leaflet"
import "leaflet/dist/leaflet.css"
import { Crosshair, Navigation } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export interface MapCheckInPoint {
  latitude: number
  longitude: number
  label?: string
}

export interface MapPickerProps {
  latitude: number
  longitude: number
  radiusMeters: number
  checkInPoint?: MapCheckInPoint | null
  readOnly?: boolean
  heightClassName?: string
  onChange?: (next: { latitude: number; longitude: number; radiusMeters: number }) => void
}

const RADIUS_PRESETS = [50, 100, 200, 500] as const

export function MapPicker({
  latitude,
  longitude,
  radiusMeters,
  checkInPoint = null,
  readOnly = false,
  heightClassName = "h-72",
  onChange,
}: MapPickerProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const mapRef = React.useRef<LeafletNS.Map | null>(null)
  const markerRef = React.useRef<LeafletNS.Marker | null>(null)
  const circleRef = React.useRef<LeafletNS.Circle | null>(null)
  const checkInMarkerRef = React.useRef<LeafletNS.Marker | null>(null)
  const checkInLineRef = React.useRef<LeafletNS.Polyline | null>(null)
  const leafletRef = React.useRef<typeof LeafletNS | null>(null)
  const onChangeRef = React.useRef(onChange)
  const radiusRef = React.useRef(radiusMeters)

  const [locating, setLocating] = React.useState(false)
  const [locateError, setLocateError] = React.useState<string | null>(null)

  React.useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  React.useEffect(() => {
    radiusRef.current = radiusMeters
  }, [radiusMeters])

  React.useEffect(() => {
    let cancelled = false
    let resizeTimer: number | undefined

    async function initLeaflet() {
      if (!containerRef.current) return
      const L = await import("leaflet")
      if (cancelled || !containerRef.current) return

      const center: [number, number] = [latitude, longitude]
      const map = L.map(containerRef.current, {
        center,
        zoom: 17,
        zoomControl: true,
        scrollWheelZoom: true,
      })

      // Google Maps street tiles — crisp, familiar view without requiring an API key
      L.tileLayer("https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", {
        maxZoom: 20,
        attribution: "&copy; Google Maps",
      }).addTo(map)

      const pinIcon = L.divIcon({
        className: "ctxh-map-pin",
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:#00568c;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(16,28,44,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#fcdc05;"></div></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      })

      const marker = L.marker(center, {
        icon: pinIcon,
        draggable: !readOnly,
        title: "Địa điểm hoạt động CTXH",
      }).addTo(map)

      const circle = L.circle(center, {
        radius: Math.max(10, radiusMeters),
        color: "#00568c",
        fillColor: "#00568c",
        fillOpacity: 0.16,
        weight: 2,
      }).addTo(map)

      if (!readOnly) {
        const emitPosition = (lat: number, lng: number) => {
          const nextLat = Number(lat.toFixed(6))
          const nextLng = Number(lng.toFixed(6))
          marker.setLatLng([nextLat, nextLng])
          circle.setLatLng([nextLat, nextLng])
          onChangeRef.current?.({
            latitude: nextLat,
            longitude: nextLng,
            radiusMeters: radiusRef.current,
          })
        }

        map.on("click", (event: LeafletNS.LeafletMouseEvent) => {
          emitPosition(event.latlng.lat, event.latlng.lng)
        })

        marker.on("dragend", () => {
          const pos = marker.getLatLng()
          emitPosition(pos.lat, pos.lng)
        })
      }

      mapRef.current = map
      markerRef.current = marker
      circleRef.current = circle
      leafletRef.current = L

      if (checkInPoint) {
        const studentPos: [number, number] = [checkInPoint.latitude, checkInPoint.longitude]
        const studentPinIcon = L.divIcon({
          className: "ctxh-checkin-pin",
          html: `<div style="width:26px;height:26px;border-radius:9999px;background:#dc2626;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(16,28,44,0.4);display:flex;align-items:center;justify-content:center;"><div style="width:7px;height:7px;border-radius:9999px;background:#ffffff;"></div></div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        })
        const studentMarker = L.marker(studentPos, {
          icon: studentPinIcon,
          draggable: false,
          title: checkInPoint.label || "Vị trí sinh viên điểm danh",
        })
          .bindTooltip(checkInPoint.label || "Vị trí SV điểm danh", { direction: "top", offset: [0, -12] })
          .addTo(map)
        const line = L.polyline([center, studentPos], {
          color: "#dc2626",
          weight: 2,
          dashArray: "6 6",
          opacity: 0.85,
        }).addTo(map)

        checkInMarkerRef.current = studentMarker
        checkInLineRef.current = line

        const bounds = circle.getBounds().extend(studentPos)
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 18 })
      }

      // Ensure tiles render properly when mounted inside a modal/drawer
      resizeTimer = window.setTimeout(() => {
        if (!cancelled) {
          map.invalidateSize()
          if (checkInPoint && circleRef.current) {
            const bounds = circleRef.current.getBounds().extend([checkInPoint.latitude, checkInPoint.longitude])
            map.fitBounds(bounds, { padding: [36, 36], maxZoom: 18 })
          }
        }
      }, 150)
    }

    void initLeaflet()

    return () => {
      cancelled = true
      if (resizeTimer !== undefined) window.clearTimeout(resizeTimer)
      mapRef.current?.remove()
      mapRef.current = null
      markerRef.current = null
      circleRef.current = null
      checkInMarkerRef.current = null
      checkInLineRef.current = null
      leafletRef.current = null
    }
    // Initialize map once per readOnly mode; coordinate & radius updates sync in effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly])

  React.useEffect(() => {
    const map = mapRef.current
    const marker = markerRef.current
    const circle = circleRef.current
    const L = leafletRef.current
    if (!map || !marker || !circle) return

    const pos: [number, number] = [latitude, longitude]
    marker.setLatLng(pos)
    circle.setLatLng(pos)
    circle.setRadius(Math.max(10, radiusMeters))

    if (checkInPoint && L) {
      const studentPos: [number, number] = [checkInPoint.latitude, checkInPoint.longitude]
      if (checkInMarkerRef.current) {
        checkInMarkerRef.current.setLatLng(studentPos)
      } else {
        const studentPinIcon = L.divIcon({
          className: "ctxh-checkin-pin",
          html: `<div style="width:26px;height:26px;border-radius:9999px;background:#dc2626;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(16,28,44,0.4);display:flex;align-items:center;justify-content:center;"><div style="width:7px;height:7px;border-radius:9999px;background:#ffffff;"></div></div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        })
        checkInMarkerRef.current = L.marker(studentPos, {
          icon: studentPinIcon,
          draggable: false,
          title: checkInPoint.label || "Vị trí sinh viên điểm danh",
        })
          .bindTooltip(checkInPoint.label || "Vị trí SV điểm danh", { direction: "top", offset: [0, -12] })
          .addTo(map)
      }

      if (checkInLineRef.current) {
        checkInLineRef.current.setLatLngs([pos, studentPos])
      } else {
        checkInLineRef.current = L.polyline([pos, studentPos], {
          color: "#dc2626",
          weight: 2,
          dashArray: "6 6",
          opacity: 0.85,
        }).addTo(map)
      }

      const bounds = circle.getBounds().extend(studentPos)
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 18 })
    } else {
      checkInMarkerRef.current?.remove()
      checkInMarkerRef.current = null
      checkInLineRef.current?.remove()
      checkInLineRef.current = null
      map.panTo(pos, { animate: true, duration: 0.25 })
    }
  }, [latitude, longitude, radiusMeters, checkInPoint])

  const handleManualChange = (field: "latitude" | "longitude" | "radiusMeters", raw: string) => {
    if (readOnly || !onChange) return
    const parsed = Number(raw)
    if (Number.isNaN(parsed)) return
    onChange({
      latitude: field === "latitude" ? parsed : latitude,
      longitude: field === "longitude" ? parsed : longitude,
      radiusMeters: field === "radiusMeters" ? Math.max(10, Math.round(parsed)) : radiusMeters,
    })
  }

  const handleLocateMe = () => {
    if (readOnly || !onChange || typeof navigator === "undefined" || !navigator.geolocation) {
      setLocateError("Trình duyệt không hỗ trợ lấy vị trí GPS.")
      return
    }
    setLocating(true)
    setLocateError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        onChange({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          radiusMeters,
        })
      },
      () => {
        setLocating(false)
        setLocateError("Không thể lấy vị trí hiện tại. Vui lòng nhấp trực tiếp lên bản đồ.")
      },
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {!readOnly && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary px-3 py-2">
            <span className="text-caption font-medium text-muted-foreground">
              Nhấp lên bản đồ hoặc kéo ghim để chọn vị trí (vòng tròn xanh hiển thị bán kính điểm danh).
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={locating}
                onClick={handleLocateMe}
                className="h-7 px-2 text-caption"
              >
                <Crosshair className="size-3.5" />
                {locating ? "Đang định vị..." : "Vị trí hiện tại"}
              </Button>
            </div>
          </div>
        )}

        <div ref={containerRef} className={`relative z-0 w-full bg-muted ${heightClassName}`} />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-3.5 py-2 text-small text-muted-foreground">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span className="inline-block size-2.5 rounded-full bg-primary" />
              Địa điểm: {latitude.toFixed(6)}, {longitude.toFixed(6)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Navigation className="size-4 text-primary" />
              Vùng hợp lệ: {radiusMeters} m
            </span>
            {checkInPoint && (
              <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                <span className="inline-block size-2.5 rounded-full bg-destructive" />
                {checkInPoint.label || "Vị trí SV"}: {checkInPoint.latitude.toFixed(6)}, {checkInPoint.longitude.toFixed(6)}
              </span>
            )}
          </div>
          <a
            href={
              checkInPoint
                ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${checkInPoint.latitude},${checkInPoint.longitude}`)}&destination=${encodeURIComponent(`${latitude},${longitude}`)}`
                : `https://www.google.com/maps?q=${encodeURIComponent(`${latitude},${longitude}`)}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className="text-caption font-medium text-primary hover:underline"
          >
            {checkInPoint ? "Xem đường đi trên Google Maps" : "Mở trên Google Maps"}
          </a>
        </div>
      </div>

      {locateError && (
        <p className="text-caption text-destructive">{locateError}</p>
      )}

      {!readOnly && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
            <div className="flex flex-wrap gap-1 pt-0.5">
              {RADIUS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChange?.({ latitude, longitude, radiusMeters: preset })}
                  className={`rounded border px-2 py-0.5 text-micro font-medium transition-colors ${
                    radiusMeters === preset
                      ? "border-primary bg-accent text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground"
                  }`}
                >
                  {preset}m
                </button>
              ))}
            </div>
          </div>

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
        </div>
      )}
    </div>
  )
}
