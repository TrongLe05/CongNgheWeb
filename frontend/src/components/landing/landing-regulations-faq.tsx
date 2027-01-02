"use client"

import * as React from "react"
import { BookOpen, HelpCircle } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DescriptionItem, DescriptionList } from "@/components/ui/description-list"
import { LANDING_FAQ_ITEMS, LANDING_REGULATIONS } from "./landing-data"

export const LandingRegulationsFaq = React.memo(function LandingRegulationsFaq() {
  return (
    <section
      id="quy-dinh"
      aria-labelledby="regulations-heading"
      className="border-t border-brand-blue/15 bg-brand-ice/50"
    >
      <div className="mx-auto max-w-[1240px] space-y-6 px-4 py-12 sm:px-6">
        <div className="max-w-2xl space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-white px-3 py-0.5 text-caption font-semibold text-brand-blue">
            <BookOpen className="size-3.5 text-brand-blue" aria-hidden />
            Chính sách &amp; Hỗ trợ sinh viên
          </span>
          <h2 id="regulations-heading" className="m-0 text-heading font-bold tracking-tight text-brand-blue">
            Quy định CTXH &amp; Câu hỏi thường gặp
          </h2>
          <p className="m-0 text-body leading-relaxed text-muted-foreground">
            Nắm rõ các tiêu chuẩn tính ngày, xác thực GPS và quy trình xin phép vắng trước khi đăng ký.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="border-brand-blue/15 bg-brand-white lg:col-span-5">
            <CardHeader>
              <div className="flex items-center gap-2">
                <BookOpen className="size-4 shrink-0 text-brand-blue" aria-hidden />
                <CardTitle as="h3" className="text-brand-blue">
                  Tóm tắt quy định CTXH
                </CardTitle>
              </div>
              <CardDescription>Các tiêu chuẩn cốt lõi áp dụng trên hệ thống CTXH DTHU.</CardDescription>
            </CardHeader>
            <CardContent>
              <DescriptionList columns={1} divided>
                {LANDING_REGULATIONS.map((reg) => (
                  <DescriptionItem key={reg.term} term={reg.term}>
                    {reg.description}
                  </DescriptionItem>
                ))}
              </DescriptionList>
            </CardContent>
          </Card>

          <Card
            id="cau-hoi"
            className="border-brand-blue/15 bg-brand-white lg:col-span-7"
          >
            <CardHeader>
              <div className="flex items-center gap-2">
                <HelpCircle className="size-4 shrink-0 text-brand-sky" aria-hidden />
                <CardTitle as="h3" className="text-brand-blue">
                  Câu hỏi thường gặp (FAQ)
                </CardTitle>
              </div>
              <CardDescription>Giải đáp nhanh các thắc mắc phổ biến của sinh viên khi tham gia CTXH.</CardDescription>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible defaultValue="faq-1">
                {LANDING_FAQ_ITEMS.map((item) => (
                  <AccordionItem key={item.id} value={item.id}>
                    <AccordionTrigger>{item.question}</AccordionTrigger>
                    <AccordionContent>
                      <p className="m-0 max-w-[65ch] leading-relaxed [text-wrap:pretty]">{item.answer}</p>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  )
})
