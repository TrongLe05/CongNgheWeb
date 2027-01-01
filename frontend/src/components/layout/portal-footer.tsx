"use client"

// Adapted from @dthu/ui 0.2.0 · block-faculty/faculty-footer (flat solid colors, NO gradients)
import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { Mail, MapPin, Phone } from "lucide-react"

export function PortalFooter() {
  return (
    <footer className="mt-auto border-t border-sidebar-border bg-dthu-navy-dark text-white">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <Image
                src="/logokonen.png"
                alt="Logo Trường Đại học Đồng Tháp"
                width={44}
                height={44}
                className="size-11 shrink-0 rounded-full bg-white object-contain p-0.5"
              />
              <div>
                <p className="text-lead font-bold text-white leading-tight">
                  Cổng Quản lý Công tác Xã hội
                </p>
                <p className="text-caption text-sidebar-foreground/80">
                  Trường Đại học Đồng Tháp (DTHU)
                </p>
              </div>
            </div>
            <p className="text-small leading-relaxed text-white/75 max-w-md">
              Hệ thống quản lý, đăng ký, điểm danh GPS minh bạch và theo dõi tiến độ tích lũy tối thiểu 8.0 ngày Công tác xã hội phục vụ xét tốt nghiệp sinh viên.
            </p>
          </div>

          {/* Navigation Column */}
          <div className="md:col-span-3 space-y-2.5">
            <h3 className="text-control font-bold text-white">Điều hướng</h3>
            <ul className="space-y-1.5 text-small">
              <li>
                <Link href="/" className="text-white/75 transition-colors hover:text-white">
                  Trang chủ
                </Link>
              </li>
              <li>
                <Link href="/activities" className="text-white/75 transition-colors hover:text-white">
                  Danh sách hoạt động CTXH
                </Link>
              </li>
              <li>
                <Link href="/#quy-dinh" className="text-white/75 transition-colors hover:text-white">
                  Quy định 8.0 ngày CTXH
                </Link>
              </li>
              <li>
                <Link href="/profile" className="text-white/75 transition-colors hover:text-white">
                  Hồ sơ & Sổ cái CTXH
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Column */}
          <div className="md:col-span-4 space-y-2.5">
            <h3 className="text-control font-bold text-white">Liên hệ hỗ trợ</h3>
            <ul className="space-y-2 text-small text-white/75">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-dthu-gold" aria-hidden />
                <span>
                  Phòng Công tác Sinh viên — Trường Đại học Đồng Tháp, 783 Phạm Hữu Lầu, P. Cao Lãnh, Đồng Tháp
                </span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="size-4 shrink-0 text-dthu-gold" aria-hidden />
                <span>0277 388 1518</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="size-4 shrink-0 text-dthu-gold" aria-hidden />
                <span>ctsv@dthu.edu.vn</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-caption text-white/65 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} Trường Đại học Đồng Tháp — Hệ thống Quản lý Hoạt động CTXH</span>
          <span>Chuẩn giao diện DTHU Kit</span>
        </div>
      </div>
    </footer>
  )
}
