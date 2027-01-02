import type {
  LandingActivityPreview,
  LandingFaqItem,
  LandingMetric,
  LandingProcessStep,
  LandingRegulationItem,
  LandingRoleFeature,
} from "./types"

export const LANDING_METRICS: readonly LandingMetric[] = [
  {
    id: "graduation-target",
    value: "8.0",
    unit: "ngày CTXH",
    label: "Định mức xét tốt nghiệp",
    detail: "Áp dụng toàn khóa cho sinh viên đại học hệ chính quy Trường ĐH Đồng Tháp.",
    accent: "red",
  },
  {
    id: "credit-step",
    value: "0.5",
    unit: "ngày / buổi",
    label: "Đơn vị quy đổi chuẩn",
    detail: "Ghi nhận theo bội số 0.5 ngày ngay khi hoàn tất điểm danh.",
    accent: "blue",
  },
  {
    id: "gps-verification",
    value: "GPS",
    unit: "Geofence",
    label: "Xác thực tại hiện trường",
    detail: "Đối chiếu bán kính tọa độ thực tế, hỗ trợ nộp minh chứng ảnh khi cần.",
    accent: "sky",
  },
  {
    id: "digital-ledger",
    value: "100%",
    unit: "trực tuyến",
    label: "Sổ cái CTXH minh bạch",
    detail: "Từ đăng ký, xếp hàng chờ, điểm danh đến xuất báo cáo đều lưu vết đầy đủ.",
    accent: "blue",
  },
] as const

export const LANDING_PROCESS_STEPS: readonly LandingProcessStep[] = [
  {
    id: "discover",
    stepNumber: "01",
    label: "Tra cứu & Đăng ký",
    shortDescription: "Chọn hoạt động phù hợp lịch học",
    detail:
      "Đăng nhập bằng tài khoản Email (@dthu.edu.vn) hoặc MSSV, lọc hoạt động theo Khoa, học kỳ hoặc số ngày CTXH và đăng ký trực tuyến trong vài giây.",
    checklist: [
      "Xem rõ số suất còn trống và hạn đóng đăng ký theo thời gian thực.",
      "Tự động vào danh sách chờ và đôn suất khi có sinh viên hủy đăng ký.",
    ],
    badge: "Bước 01 · Trực tuyến",
  },
  {
    id: "prepare",
    stepNumber: "02",
    label: "Theo dõi lịch & Chuẩn bị",
    shortDescription: "Nhận thông báo thời gian & bản đồ",
    detail:
      "Kiểm tra thời gian tổ chức, vị trí địa điểm trên bản đồ Geofence và yêu cầu từ Ban tổ chức để chủ động sắp xếp lịch học tập.",
    checklist: [
      "Hủy đăng ký miễn phí trước thời điểm đóng đăng ký.",
      "Gửi đơn xin phép vắng kèm minh chứng nếu phát sinh lý do đột xuất.",
    ],
    badge: "Bước 02 · Chủ động",
  },
  {
    id: "checkin",
    stepNumber: "03",
    label: "Điểm danh GPS",
    shortDescription: "Xác thực nhanh ngay tại địa điểm",
    detail:
      "Khi Ban tổ chức mở phiên điểm danh, sinh viên thực hiện điểm danh vào/ra ngay trên điện thoại trong phạm vi bán kính GPS hợp lệ.",
    checklist: [
      "Xác nhận vị trí tức thì mà không cần xếp hàng ký giấy thủ công.",
      "Có kênh gửi khiếu nại kèm ảnh minh chứng nếu GPS bị nhiễu.",
    ],
    badge: "Bước 03 · Minh bạch",
  },
  {
    id: "ledger",
    stepNumber: "04",
    label: "Cộng ngày vào Sổ cái",
    shortDescription: "Tích lũy đủ 8.0 ngày xét tốt nghiệp",
    detail:
      "Sau khi hoạt động kết thúc và được xác nhận, số ngày CTXH được cộng tự động vào Hồ sơ cá nhân để sinh viên theo dõi xuyên suốt khóa học.",
    checklist: [
      "Biểu đồ tiến độ hiển thị trực quan số ngày đã đạt so với mốc 8.0 ngày.",
      "Đồng bộ trực tiếp với báo cáo tổng hợp của Khoa và Phòng Công tác Sinh viên.",
    ],
    badge: "Bước 04 · Tự động",
  },
] as const

export const LANDING_PREVIEW_ACTIVITIES: readonly LandingActivityPreview[] = [
  {
    id: "preview-1",
    title: "Chiến dịch Mùa hè xanh — Vệ sinh & trồng cây khuôn viên trường",
    category: "environment",
    categoryLabel: "Tình nguyện môi trường",
    days: "1.0 ngày",
    location: "Khuôn viên Trường Đại học Đồng Tháp",
    schedule: "Triển khai theo kế hoạch học kỳ",
    unit: "Đoàn Thanh niên — Hội Sinh viên",
    status: "Định kỳ",
  },
  {
    id: "preview-2",
    title: "Ngày hội Hiến máu — Giọt hồng Đất Sen Hồng",
    category: "community",
    categoryLabel: "An sinh cộng đồng",
    days: "1.5 ngày",
    location: "Hội trường H1 — DTHU",
    schedule: "Triển khai theo kế hoạch học kỳ",
    unit: "Phòng Công tác Sinh viên",
    status: "Định kỳ",
  },
  {
    id: "preview-3",
    title: "Tiếp sức mùa thi & Hỗ trợ tân sinh viên",
    category: "support",
    categoryLabel: "Hỗ trợ sinh viên",
    days: "1.0 ngày",
    location: "Nhà học B1 & Cổng chính DTHU",
    schedule: "Đầu năm học & mùa tuyển sinh",
    unit: "Liên chi Hội các Khoa",
    status: "Định kỳ",
  },
  {
    id: "preview-4",
    title: "Chủ nhật xanh — Thu gom phân loại rác thải nhựa học đường",
    category: "environment",
    categoryLabel: "Tình nguyện môi trường",
    days: "0.5 ngày",
    location: "Khu Ký túc xá & Giảng đường C",
    schedule: "Cuối tuần theo lịch Đoàn Trường",
    unit: "CLB Môi trường DTHU",
    status: "Định kỳ",
  },
  {
    id: "preview-5",
    title: "Tập huấn kỹ năng công tác xã hội & sơ cấp cứu cơ bản",
    category: "support",
    categoryLabel: "Hỗ trợ sinh viên",
    days: "0.5 ngày",
    location: "Hội trường H2 — DTHU",
    schedule: "Triển khai theo kế hoạch học kỳ",
    unit: "Phòng Công tác Sinh viên",
    status: "Định kỳ",
  },
  {
    id: "preview-6",
    title: "Thăm hỏi, trao quà gia đình chính sách & trẻ em vùng khó khăn",
    category: "community",
    categoryLabel: "An sinh cộng đồng",
    days: "1.0 ngày",
    location: "Địa bàn tỉnh Đồng Tháp",
    schedule: "Các đợt cao điểm thiện nguyện",
    unit: "Ban tổ chức CTXH cấp Trường",
    status: "Định kỳ",
  },
] as const

export const LANDING_ROLES: readonly LandingRoleFeature[] = [
  {
    id: "student",
    audience: "Sinh viên DTHU",
    subtitle: "Chủ động lộ trình hoàn thành 8.0 ngày CTXH ngay từ năm nhất.",
    accent: "blue",
    highlights: [
      "Tra cứu lịch hoạt động mở đăng ký theo Khoa và học kỳ.",
      "Điểm danh GPS nhanh trên điện thoại, gửi minh chứng ảnh trực tuyến.",
      "Theo dõi Sổ cái tích lũy và lịch sử tham gia chi tiết từng học kỳ.",
    ],
    ctaLabel: "Đăng nhập sinh viên",
    ctaHref: "/login",
  },
  {
    id: "organizer",
    audience: "Ban tổ chức & Đoàn - Hội",
    subtitle: "Tổ chức, điều phối đăng ký và điểm danh hiện trường gọn nhẹ.",
    accent: "sky",
    highlights: [
      "Tạo hoạt động kèm cấu hình bản đồ Geofence, chỉ tiêu và danh sách ưu tiên.",
      "Mở/đóng phiên điểm danh, duyệt nhanh ca bất thường GPS và đơn khiếu nại.",
      "Quản lý danh sách đăng ký, tự động đôn danh sách chờ theo thời gian thực.",
    ],
    ctaLabel: "Mở không gian vận hành",
    ctaHref: "/admin/activities",
  },
  {
    id: "faculty-admin",
    audience: "Cán bộ Khoa & Phòng CTSV",
    subtitle: "Giám sát tỷ lệ đạt chuẩn xét tốt nghiệp và kiểm toán minh bạch.",
    accent: "red",
    highlights: [
      "Phê duyệt đề xuất hoạt động theo phạm vi Khoa hoặc toàn Trường.",
      "Theo dõi tiến độ đạt ≥ 8.0 ngày CTXH theo Khoa, Khóa, Lớp và xuất Excel.",
      "Phân quyền động RBAC và lưu vết đầy đủ Nhật ký hệ thống (Audit Logs).",
    ],
    ctaLabel: "Xem báo cáo tổng hợp",
    ctaHref: "/admin",
  },
] as const

export const LANDING_REGULATIONS: readonly LandingRegulationItem[] = [
  {
    term: "Định mức bắt buộc",
    description:
      "Tối thiểu 8.0 ngày Công tác xã hội tích lũy toàn khóa để đủ điều kiện xét tốt nghiệp đại học hệ chính quy.",
  },
  {
    term: "Mức quy đổi điểm",
    description:
      "Tính theo bội số 0.5 ngày / buổi hoạt động (0.5, 1.0, 1.5 ngày tùy thời lượng và quy mô chương trình).",
  },
  {
    term: "Xác thực tham gia",
    description:
      "Điểm danh vào/ra bằng định vị GPS trong bán kính Geofence hoặc xét duyệt minh chứng ảnh khi có sự cố thiết bị.",
  },
  {
    term: "Chính sách hủy & vắng",
    description:
      "Hủy miễn phí trước hạn đóng đăng ký; gửi đơn xin vắng có minh chứng khi gặp việc đột xuất.",
  },
] as const

export const LANDING_FAQ_ITEMS: readonly LandingFaqItem[] = [
  {
    id: "faq-1",
    question: "Sinh viên cần tích lũy tối thiểu bao nhiêu ngày Công tác xã hội để xét tốt nghiệp?",
    answer:
      "Theo quy định hiện hành của Trường Đại học Đồng Tháp, sinh viên đại học hệ chính quy cần tích lũy tối thiểu 8.0 ngày Công tác xã hội trong toàn khóa học. Mỗi hoạt động được quy đổi theo bội số 0.5 ngày tùy thời lượng và tính chất.",
  },
  {
    id: "faq-2",
    question: "Điểm danh GPS hoạt động như thế nào nếu điện thoại bị sai lệch vị trí?",
    answer:
      "Hệ thống đối chiếu tọa độ GPS thiết bị với bán kính Geofence do Ban tổ chức thiết lập tại địa điểm tổ chức. Nếu GPS không ổn định hoặc thiết bị gặp sự cố, bạn có thể nộp minh chứng ảnh ngay trong mục khiếu nại điểm danh để Ban tổ chức duyệt thủ công.",
  },
  {
    id: "faq-3",
    question: "Tôi đã đăng ký nhưng có lịch học đột xuất thì có thể hủy đăng ký không?",
    answer:
      "Trong thời gian hoạt động còn mở đăng ký, bạn có thể chủ động hủy trực tiếp để hệ thống tự động chuyển suất cho danh sách chờ. Sau khi đóng đăng ký, bạn cần gửi đơn xin phép vắng kèm lý do chính đáng để Ban tổ chức xem xét.",
  },
  {
    id: "faq-4",
    question: "Làm sao để kiểm tra tổng số ngày CTXH đã tích lũy và lịch sử tham gia?",
    answer:
      "Sau khi đăng nhập, mở mục Hồ sơ & Sổ cái CTXH (/profile) ở góc trên bên phải. Hệ thống hiển thị rõ thanh tiến độ so với mốc 8.0 ngày cùng bảng lịch sử từng hoạt động, trạng thái điểm danh và số ngày được cộng.",
  },
] as const
