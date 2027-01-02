"use client"

// @dthu/ui 0.2.0 · block-faculty (official FacultyFooter, flat solid colors, zero gradients)
import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Mail, MapPin, Phone } from "lucide-react"

export interface FacultyLink {
  label: string
  href: string
  isBold?: boolean
  isItalic?: boolean
}

export interface FacultyFooterProps {
  brandTitle?: string
  brandDescription?: string
  logoSrc?: string
  aboutTitle?: string
  aboutLinks?: FacultyLink[]
  coursesTitle?: string
  courses?: FacultyLink[]
  contactTitle?: string
  addressLine1?: string
  addressLine2?: string
  addressLine3?: string
  phone?: string
  phoneTel?: string
  email?: string
  consultationText?: string
  consultationHref?: string
  onConsultationClick?: () => void
  facebookUrl?: string
  youtubeUrl?: string
  linkedinUrl?: string
  sitemapHref?: string
  contactHref?: string
  className?: string
  onNavigate?: (href: string) => void
}

function FacebookIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  )
}

function YoutubeIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  )
}

function LinkedinIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  )
}

const FOOTER_LINK =
  "inline-flex min-h-11 items-center text-control text-white/90 no-underline transition-colors hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"

const DEFAULT_ABOUT_LINKS: FacultyLink[] = [
  { label: "Trang chủ cổng CTXH", href: "/" },
  { label: "Danh sách hoạt động", href: "/activities" },
  { label: "Quy định 8.0 ngày CTXH", href: "/#quy-dinh" },
  { label: "Quy trình tham gia", href: "/#quy-trinh" },
  { label: "Hồ sơ & Sổ cái CTXH", href: "/profile", isBold: true },
]

const DEFAULT_COURSES: FacultyLink[] = [
  { label: "Chương trình CTXH tiêu biểu", href: "/#hoat-dong" },
  { label: "Hoạt động đang mở đăng ký", href: "/activities" },
  { label: "Hướng dẫn điểm danh GPS", href: "/#quy-trinh" },
  { label: "Tiêu chuẩn xét tốt nghiệp 8.0 ngày", href: "/#quy-dinh" },
  { label: "Câu hỏi thường gặp (FAQ)", href: "/#cau-hoi", isItalic: true },
]

export const FacultyFooter = React.memo(function FacultyFooter({
  brandTitle = "Cổng Quản lý Công tác Xã hội",
  brandDescription = "Hệ thống quản lý, đăng ký, điểm danh GPS minh bạch và theo dõi tiến độ tích lũy tối thiểu 8.0 ngày Công tác xã hội phục vụ xét tốt nghiệp sinh viên Trường Đại học Đồng Tháp.",
  logoSrc = "/logokonen.png",
  aboutTitle = "Điều hướng nhanh",
  aboutLinks = DEFAULT_ABOUT_LINKS,
  coursesTitle = "Nhóm hoạt động CTXH",
  courses = DEFAULT_COURSES,
  contactTitle = "Liên hệ hỗ trợ",
  addressLine1 = "Phòng Công tác Sinh viên,",
  addressLine2 = "Trường Đại học Đồng Tháp,",
  addressLine3 = "783 Phạm Hữu Lầu, P. Cao Lãnh, Đồng Tháp",
  phone = "0277 388 1518",
  phoneTel = "+842773881518",
  email = "ctsv@dthu.edu.vn",
  consultationText = "Khám phá hoạt động",
  consultationHref = "/activities",
  onConsultationClick,
  facebookUrl = "https://www.facebook.com/dongthapuni",
  youtubeUrl = "https://www.youtube.com/@dongthapuni",
  linkedinUrl = "https://www.linkedin.com",
  sitemapHref = "/activities",
  contactHref = "/#cau-hoi",
  className = "",
  onNavigate,
}: FacultyFooterProps) {
  const currentYear = new Date().getFullYear()

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (onNavigate) {
      e.preventDefault()
      onNavigate(href)
    }
  }

  return (
    <footer data-ui="footer" className={`mt-auto font-sans bg-brand-blue text-brand-white/95 ${className}`}>
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-12 pb-8 md:pt-14 md:pb-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-12">
          {/* Cột 1: Logo & Giới thiệu & Mạng xã hội */}
          <div className="flex flex-col justify-between lg:col-span-4">
            <div>
              <Link
                href="/"
                onClick={(e) => handleLink(e, "/")}
                className="mb-4 inline-flex items-center gap-3 text-white no-underline"
                aria-label={`Trang chủ ${brandTitle}`}
              >
                <Image
                  src={logoSrc}
                  alt="Logo Trường Đại học Đồng Tháp"
                  width={48}
                  height={48}
                  className="size-12 shrink-0 rounded-full bg-white object-contain p-1"
                />
                <span>
                  <span className="block text-lead font-bold leading-tight text-white">{brandTitle}</span>
                  <span className="block text-caption text-white/90">Trường Đại học Đồng Tháp (DTHU)</span>
                </span>
              </Link>
              <p className="mb-6 max-w-[44ch] text-small leading-relaxed text-white/90">{brandDescription}</p>
            </div>

            <div className="flex items-center gap-3">
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Facebook ${brandTitle}`}
                className="flex size-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-white"
              >
                <FacebookIcon size={18} />
              </a>
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Kênh YouTube Trường Đại học Đồng Tháp"
                className="flex size-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-white"
              >
                <YoutubeIcon size={18} />
              </a>
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`LinkedIn ${brandTitle}`}
                className="flex size-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-white"
              >
                <LinkedinIcon size={18} />
              </a>
            </div>
          </div>

          {/* Cột 2: Điều hướng */}
          <div className="lg:col-span-2">
            <h2 className="mb-2 text-base font-bold text-white">{aboutTitle}</h2>
            <ul className="m-0 list-none space-y-0.5 p-0">
              {aboutLinks.map((item) => (
                <li key={`${item.href}-${item.label}`}>
                  <a
                    href={item.href}
                    onClick={(e) => handleLink(e, item.href)}
                    className={
                      item.isBold
                        ? "inline-flex min-h-11 items-center text-control font-bold text-white no-underline transition-colors hover:underline focus-visible:outline-white"
                        : FOOTER_LINK
                    }
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Cột 3: Nhóm hoạt động */}
          <div className="lg:col-span-3">
            <h2 className="mb-2 text-base font-bold text-white">{coursesTitle}</h2>
            <ul className="m-0 list-none space-y-0.5 p-0">
              {courses.map((item) => (
                <li key={`${item.href}-${item.label}`}>
                  <a
                    href={item.href}
                    onClick={(e) => handleLink(e, item.href)}
                    className={`${FOOTER_LINK} ${item.isItalic ? "italic" : ""}`}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Cột 4: Liên hệ */}
          <div className="lg:col-span-3">
            <h2 className="mb-2 text-base font-bold text-white">{contactTitle}</h2>
            <ul className="m-0 list-none space-y-1 p-0">
              <li className="flex items-start gap-3 py-1.5">
                <MapPin size={18} className="mt-1 shrink-0 text-brand-ice" aria-hidden="true" />
                <span className="text-small leading-relaxed text-brand-white/95">
                  {addressLine1}
                  <br />
                  {addressLine2}
                  <br />
                  {addressLine3}
                </span>
              </li>
              <li className="flex items-center gap-3">
                <Phone size={18} className="shrink-0 text-brand-ice" aria-hidden="true" />
                <a href={`tel:${phoneTel}`} className={FOOTER_LINK}>
                  {phone}
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Mail size={18} className="shrink-0 text-brand-ice" aria-hidden="true" />
                <a href={`mailto:${email}`} className={FOOTER_LINK}>
                  {email}
                </a>
              </li>
            </ul>

            <div className="mt-4">
              <a
                href={consultationHref}
                onClick={(e) => {
                  if (onConsultationClick) {
                    e.preventDefault()
                    onConsultationClick()
                  } else {
                    handleLink(e, consultationHref)
                  }
                }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-brand-red px-5 py-2.5 text-control font-semibold text-brand-white no-underline transition-colors hover:bg-brand-red-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>{consultationText}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar — brand-blue-dark + border-top 3px brand-red */}
      <div className="border-t-[3px] border-brand-red bg-brand-blue-dark">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-3 px-4 py-4 text-small sm:px-6 md:flex-row md:items-center md:justify-between">
          <p className="m-0 text-left text-small text-white/90">
            &copy; {currentYear}{" "}
            <Link
              href="/"
              onClick={(e) => handleLink(e, "/")}
              className="inline-flex min-h-11 items-center font-medium text-white no-underline transition-colors hover:underline focus-visible:outline-white"
            >
              {brandTitle}
            </Link>
            . Trường Đại học Đồng Tháp.
          </p>
          <div className="flex items-center gap-6">
            <a
              href={sitemapHref}
              onClick={(e) => handleLink(e, sitemapHref)}
              className="inline-flex min-h-11 items-center text-control text-white/90 no-underline transition-colors hover:text-white hover:underline focus-visible:outline-white"
            >
              Hoạt động CTXH
            </a>
            <a
              href={contactHref}
              onClick={(e) => handleLink(e, contactHref)}
              className="inline-flex min-h-11 items-center text-control text-white/90 no-underline transition-colors hover:text-white hover:underline focus-visible:outline-white"
            >
              Hướng dẫn &amp; Hỗ trợ
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
})
