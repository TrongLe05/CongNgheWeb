"use client"

import * as React from "react"
import { AlertTriangle, Calendar, CheckCircle2, MinusCircle, Trophy } from "lucide-react"
import type { SocialWorkSummary } from "@/services/user-service"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface SocialWorkHistoryListProps {
  summary: SocialWorkSummary | null
  loading: boolean
  page: number
  onPageChange: (nextPage: number) => void
}

export function SocialWorkHistoryList({
  summary,
  loading,
  page,
  onPageChange,
}: SocialWorkHistoryListProps) {
  const totalDays = summary?.totalDays ?? 0
  const targetDays = summary?.targetDays ?? 8.0
  const isCompleted = summary?.isCompleted ?? false
  const progressPercent = Math.min(100, Math.max(0, (totalDays / targetDays) * 100))

  const items = summary?.history.items ?? []
  const totalPages = Math.max(1, summary?.history.totalPages ?? 1)

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="size-5 text-primary" />
            Tiến độ & Lịch sử Công tác Xã hội
          </CardTitle>
          <CardDescription>
            Theo dõi tổng ngày CTXH tích lũy và trạng thái từng hoạt động đã tham gia.
          </CardDescription>
        </div>
        <Badge variant={isCompleted ? "success" : "warning"}>
          {isCompleted ? "Đạt chuẩn tốt nghiệp" : "Chưa đạt chuẩn"}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Flat Solid Progress Bar (No Gradient) */}
        <div className="rounded-md border border-border bg-card p-4 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-small font-semibold text-foreground">Tổng ngày CTXH tích lũy</span>
            <span className="text-heading font-bold text-foreground">
              {totalDays.toFixed(1)} <span className="text-small font-normal text-muted-foreground">/ {targetDays.toFixed(1)} ngày</span>
            </span>
          </div>
          <div
            className="h-3 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={totalDays}
            aria-valuemin={0}
            aria-valuemax={targetDays}
          >
            <div
              className={`h-full transition-all ${isCompleted ? "bg-success" : "bg-primary"}`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-caption text-muted-foreground">
            {isCompleted
              ? "Chúc mừng! Bạn đã hoàn thành đủ số ngày Công tác Xã hội theo quy định."
              : `Còn thiếu ${Math.max(0, targetDays - totalDays).toFixed(1)} ngày CTXH để đạt chuẩn ${targetDays.toFixed(1)} ngày.`}
          </p>
        </div>

        {/* Match-History Cards */}
        {loading ? (
          <p className="py-6 text-center text-small text-muted-foreground">
            Đang tải lịch sử hoạt động CTXH...
          </p>
        ) : items.length === 0 ? (
          <div className="rounded-md border border-dashed border-border p-8 text-center text-small text-muted-foreground">
            Chưa có lịch sử tham gia hoạt động CTXH nào.
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((item) => {
              const isWin = item.visualState === "WIN_GREEN"
              const isLoss = item.visualState === "LOSS_RED"

              const cardStyle = isWin
                ? "border-success/30 border-l-4 border-l-success bg-success/10"
                : isLoss
                  ? "border-destructive/30 border-l-4 border-l-destructive bg-destructive/10"
                  : "border-border border-l-4 border-l-muted-foreground bg-muted/30"

              const dateText = new Date(item.startTime).toLocaleDateString("vi-VN", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })

              return (
                <div
                  key={`${item.activityId}-${item.startTime}`}
                  className={`flex flex-col gap-2 rounded-md border p-3.5 sm:flex-row sm:items-center sm:justify-between ${cardStyle}`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isWin ? (
                        <CheckCircle2 className="size-4 shrink-0 text-success" />
                      ) : isLoss ? (
                        <AlertTriangle className="size-4 shrink-0 text-destructive" />
                      ) : (
                        <MinusCircle className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="font-semibold text-foreground">{item.title}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3.5" />
                        {dateText}
                      </span>
                      <span>•</span>
                      <span>Trạng thái: {item.registrationStatus}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    {item.hasDisciplineWarning && (
                      <Badge variant="destructive">Cảnh báo trừ điểm rèn luyện</Badge>
                    )}
                    {isWin ? (
                      <Badge variant="success">+{item.daysAwarded.toFixed(1)} ngày</Badge>
                    ) : isLoss ? (
                      <Badge variant="destructive">Vắng mặt (0.0 ngày)</Badge>
                    ) : (
                      <Badge variant="secondary">0.0 ngày</Badge>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2 text-caption text-muted-foreground">
            <span>
              Trang {page} / {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                Trước
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
