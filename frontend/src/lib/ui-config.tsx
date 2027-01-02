"use client"

// @dthu/ui 0.2.0 · ui-config
import * as React from "react"

export type UiSize = "sm" | "default" | "lg"

export const viLabels = {
  // chung
  close: "Đóng",
  cancel: "Hủy",
  confirm: "Đồng ý",
  clear: "Xóa",
  search: "Tìm…",
  searchLabel: "Tìm kiếm",
  select: "Chọn…",
  selectAll: "Chọn tất cả",
  clearSelection: "Xóa tất cả lựa chọn",
  noResults: "Không có kết quả",
  noData: "Không có dữ liệu",
  loading: "Đang tải…",
  yes: "Có",
  no: "Không",
  // phân trang
  pagination: "Phân trang",
  prevPage: "Trang trước",
  nextPage: "Trang sau",
  page: (n: number) => `Trang ${n}`,
  // ngày giờ
  pickDate: "Chọn ngày",
  pickDateRange: "Chọn khoảng ngày",
  pickTime: "Chọn giờ",
  today: "Hôm nay",
  hour: "Giờ",
  minute: "Phút",
  calendarMonth: (m: number) => `Tháng ${m}`,
  calendarWeekday: (day: number) => (day === 0 ? "CN" : `T${day + 1}`),
  // thao tác chung
  confirmAction: "Xác nhận",
  remove: "Xóa",
  removeItem: (name: string) => `Xóa ${name}`,
  clearSelected: "Xóa lựa chọn",
  deselectAll: "Bỏ chọn tất cả",
  selectedCount: (n: number) => `Đã chọn ${n} mục`,
  searchResults: "Kết quả tìm kiếm",
  suggestions: "Gợi ý",
  showMore: "Xem thêm",
  moreActions: "Thêm thao tác",
  refresh: "Làm mới",
  reset: "Đặt lại",
  increase: "Tăng",
  decrease: "Giảm",
  loadingOverlay: "Đang tải...",
  spinner: "Đang tải",
  // điều hướng, bố cục
  breadcrumb: "Đường dẫn",
  anchorNav: "Mục lục trang",
  scrollTop: "Lên đầu trang",
  toolbar: "Thanh công cụ",
  collapseSider: "Thu gọn thanh bên",
  expandSider: "Mở rộng thanh bên",
  sidebarTitle: "Menu chức năng",
  sidebarDescription: "Điều hướng chính của ứng dụng.",
  toggleSidebar: "Đóng/mở thanh menu",
  speedDial: "Hành động nhanh",
  // thông báo, kết quả
  dismissBanner: "Đóng thông báo",
  resultSuccess: "Thành công",
  resultError: "Thất bại",
  resultInfo: "Thông tin",
  resultWarning: "Cảnh báo",
  result404: "Không tìm thấy trang",
  result403: "Không có quyền truy cập",
  result500: "Lỗi hệ thống",
  // Chart, StatTile
  chartCategory: "Danh mục",
  chartDataTable: (label: string) => `Bảng dữ liệu: ${label}`,
  chartLegend: "Chú giải",
  trendUp: "Tăng",
  trendDown: "Giảm",
  trendFlat: "Không đổi",
  // FileUpload
  uploadTitle: "Kéo thả tệp vào đây hoặc bấm để chọn",
  uploadList: "Tệp đã chọn",
  uploadFormats: (formats: string) => `Định dạng: ${formats}`,
  uploadMaxSize: (size: string) => `tối đa ${size}/tệp`,
  uploadMaxFiles: (n: number) => `tối đa ${n} tệp`,
  uploadBadType: (name: string) => `"${name}": định dạng không được hỗ trợ`,
  uploadTooLarge: (name: string, size: string) => `"${name}": vượt quá dung lượng tối đa ${size}`,
  uploadTooMany: (name: string, max: number) => `"${name}": vượt quá số tệp tối đa (${max})`,
  uploadProgress: (name: string) => `Tiến độ tải ${name}`,
  // Carousel
  carouselPrev: "Hoạt động trước",
  carouselNext: "Hoạt động tiếp theo",
  carouselDots: "Chọn trang hiển thị",
  carouselGoTo: (n: number) => `Đến vị trí ${n}`,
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
