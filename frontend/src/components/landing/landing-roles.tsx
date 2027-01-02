import * as React from "react"
import Link from "next/link"
import { ArrowRight, BarChart3, CheckCircle2, ClipboardList, GraduationCap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { LANDING_ROLES } from "./landing-data"
import type { LandingRoleFeature } from "./types"

function getRoleStyle(accent: LandingRoleFeature["accent"]) {
  switch (accent) {
    case "sky":
      return {
        tag: "Vận hành hoạt động",
        tagCls: "border border-brand-sky/40 bg-brand-ice text-brand-blue",
        iconCls: "text-brand-sky",
        icon: <ClipboardList className="size-5 shrink-0" aria-hidden />,
        btn: "border-brand-sky-hover bg-brand-sky-hover text-brand-white hover:border-brand-blue hover:bg-brand-blue",
      }
    case "red":
      return {
        tag: "Phê duyệt & Báo cáo",
        tagCls: "bg-brand-red/10 text-brand-red",
        iconCls: "text-brand-red",
        icon: <BarChart3 className="size-5 shrink-0" aria-hidden />,
        btn: "border-brand-red bg-brand-red text-brand-white hover:border-brand-red-hover hover:bg-brand-red-hover",
      }
    default:
      return {
        tag: "Trải nghiệm sinh viên",
        tagCls: "bg-brand-ice text-brand-blue",
        iconCls: "text-brand-blue",
        icon: <GraduationCap className="size-5 shrink-0" aria-hidden />,
        btn: "border-brand-blue bg-brand-blue text-brand-white hover:border-brand-blue-dark hover:bg-brand-blue-dark",
      }
  }
}

/** Server Component: Clear role-based value proposition for Students, Organizers, and Faculty Admins. */
export function LandingRoles() {
  return (
    <section aria-labelledby="roles-heading" className="bg-brand-white">
      <div className="mx-auto max-w-[1240px] space-y-6 px-4 py-12 sm:px-6">
        <div className="max-w-2xl space-y-2">
          <span className="inline-flex items-center rounded-full bg-brand-ice px-3 py-0.5 text-caption font-semibold text-brand-blue">
            Hệ sinh thái số hóa đồng bộ
          </span>
          <h2 id="roles-heading" className="m-0 text-heading font-bold tracking-tight text-brand-blue">
            Thiết kế chuyên biệt cho từng vai trò
          </h2>
          <p className="m-0 text-body leading-relaxed text-muted-foreground">
            Kết nối liền mạch giữa sinh viên tham gia, Ban tổ chức tại hiện trường và Cán bộ Khoa / Phòng
            Công tác Sinh viên trên một nền tảng thống nhất.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {LANDING_ROLES.map((role) => {
            const style = getRoleStyle(role.accent)
            return (
              <Card
                key={role.id}
                className="flex flex-col justify-between border-brand-blue/15 bg-brand-white"
              >
                <div>
                  <CardHeader className="space-y-2.5">
                    <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-micro font-semibold ${style.tagCls}`}>
                      {style.tag}
                    </span>
                    <div className="space-y-1">
                      <CardTitle as="h3" className="flex items-center gap-2 text-title text-brand-blue">
                        <span className={style.iconCls}>{style.icon}</span>
                        <span>{role.audience}</span>
                      </CardTitle>
                      <CardDescription>{role.subtitle}</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="m-0 list-none space-y-2.5 p-0 text-small text-foreground">
                      {role.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-sky" aria-hidden />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </div>
                <CardFooter className="border-t border-brand-blue/10 pt-4">
                  <Button asChild className={`w-full ${style.btn}`}>
                    <Link href={role.ctaHref}>
                      {role.ctaLabel}
                      <ArrowRight aria-hidden />
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      </div>
    </section>
  )
}
