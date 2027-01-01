"use client"

// @dthu/ui 0.2.0 · ui-config
import * as React from "react"

export type UiSize = "sm" | "default" | "lg"

const VI_WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const

export const viLabels = {
  close: "Đóng",
  cancel: "Hủy",
  confirm: "Đồng ý",
  clear: "Xóa",
  search: "Tìm…",
  searchLabel: "Tìm kiếm",
  loading: "Đang tải…",
  sidebarTitle: "Menu chức năng",
  sidebarDescription: "Điều hướng chính của ứng dụng.",
  toggleSidebar: "Đóng/mở thanh menu",
  pickDate: "Chọn ngày",
  pickDateRange: "Chọn khoảng ngày",
  pickTime: "Chọn giờ",
  hour: "Giờ",
  minute: "Phút",
  today: "Hôm nay",
  calendarMonth: (month: number) => `Tháng ${month}`,
  calendarWeekday: (day: number) => VI_WEEKDAYS[day] ?? "",
  uploadTitle: "Kéo thả tệp vào đây hoặc bấm để chọn",
  uploadFormats: (formats: string) => `Định dạng: ${formats}`,
  uploadMaxSize: (max: string) => `Tối đa ${max}`,
  uploadMaxFiles: (count: number) => `Tối đa ${count} tệp`,
  uploadBadType: (name: string) => `Tệp "${name}" không đúng định dạng cho phép.`,
  uploadTooLarge: (name: string, max: string) => `Tệp "${name}" vượt quá giới hạn ${max}.`,
  uploadTooMany: (name: string, max: number) => `Không thể thêm "${name}" (tối đa ${max} tệp).`,
  uploadList: "Danh sách tệp đính kèm",
  uploadProgress: (name: string) => `Tiến độ tải lên ${name}`,
  removeItem: (name: string) => `Xóa ${name}`,
}

export type UiLabels = typeof viLabels

export interface UiConfig {
  locale: string
  dateFormat: string
  size: UiSize
  labels: UiLabels
}

export const defaultUiConfig: UiConfig = {
  locale: "vi-VN",
  dateFormat: "dd/MM/yyyy",
  size: "default",
  labels: viLabels,
}

const UiContext = React.createContext<UiConfig>(defaultUiConfig)

export interface UiProviderProps extends Partial<Omit<UiConfig, "labels">> {
  labels?: Partial<UiLabels>
  children: React.ReactNode
}

export function UiProvider({ children, labels, locale, dateFormat, size }: UiProviderProps) {
  const parent = React.useContext(UiContext)
  const value = React.useMemo<UiConfig>(
    () => ({
      locale: locale ?? parent.locale,
      dateFormat: dateFormat ?? parent.dateFormat,
      size: size ?? parent.size,
      labels: labels ? { ...parent.labels, ...labels } : parent.labels,
    }),
    [parent, labels, locale, dateFormat, size],
  )
  return <UiContext value={value}>{children}</UiContext>
}

export function useUiConfig(): UiConfig {
  return React.useContext(UiContext)
}
