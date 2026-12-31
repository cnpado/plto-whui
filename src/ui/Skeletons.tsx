/*
 * 데이터를 기다리는 동안의 자리표시. 고정 틀(frame)이 화면을 바꿀 때와 표가 데이터를 불러올 때 쓴다.
 * 자리·크기는 실제 머리말(PageHeader)·표(OrderTable)와 같게 둬서, 데이터가 오면 칸만 바뀌어 보이게 한다.
 */
import { SupportPanel } from "@/components/ui/panel"
import { memo, useId } from "react"
import { Menu } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { useDefaultLayout } from "@/components/ui/resizable"
import { TABLE } from "@/lib/table-tokens"
import { cn } from "@/lib/utils"
import { openDrawer } from "@/ui/shell/Shell"

export function Bar({ w, className }: { w?: number; className?: string }) {
  return <span className={cn("block h-4 shrink-0 motion-safe:animate-pulse rounded bg-muted", className)} style={w ? { width: w } : undefined} />
}

/** 컨트롤 자리(버튼·입력칸, 32px). */
function Ctl({ w, className }: { w?: number; className?: string }) {
  return <Bar w={w} className={cn("h-8 rounded-md", className)} />
}

/** 머리말 자리표시. 제목과 ☰는 진짜로 그린다(화면을 바꾸자마자 제목이 바뀌어 보이게). */
export function HeaderSkeleton({ title, statuses = false }: { title: string; statuses?: boolean }) {
  return (
    <div className="bg-background text-foreground" aria-busy="true">
      <div className="flex h-12 items-center justify-between gap-4 px-4 [@media(height<800px)]:h-10">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="메뉴 열기" className="-ml-2" onClick={openDrawer}>
            <Menu className="size-5" />
          </Button>
          <h1 className="type-title whitespace-nowrap">{title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Ctl w={88} />
          <Ctl w={76} />
        </div>
      </div>
      <div className="mt-1 flex items-center gap-2 px-4">
        <Ctl w={168} />
        <Ctl className="flex-1" />
        <Ctl w={96} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-2">
          <Ctl w={332} />
          <Ctl w={360} />
        </div>
        <div className="flex items-center gap-1">
          <Ctl w={96} />
          <Ctl w={112} />
        </div>
      </div>
      <div className={statuses ? "h-1" : "h-3"} />
      {/* 검색 조건 아래는 상태 줄(PageHeader와 같게). 작업 화면에는 없다. */}
      {statuses && (
        <div className="my-3 flex items-center gap-1 px-4 [@media(height<800px)]:my-1">
          {Array.from({ length: 6 }, (_, i) => <Bar key={i} w={72} className="h-7 rounded-full" />)}
        </div>
      )}
    </div>
  )
}

/** 표 카드 맨 윗줄의 유형 탭 자리표시(TypeTabs와 같은 높이). */
export function TypeTabsSkeleton() {
  return (
    <div className="flex h-9 shrink-0 items-center gap-6 px-3">
      {Array.from({ length: 4 }, (_, i) => <Bar key={i} w={72} />)}
    </div>
  )
}

/** 열마다 다른 폭(실제 표처럼 보이게). */
const COLS = [64, 40, 120, 88, 88, 112, 72, 220, 120, 56, 160]

// 다섯 줄마다 같은 너비가 반복된다. 각 막대에 DOM과 애니메이션을 만들지 않고 한 면에 반복해 그린다.
const rowStep = TABLE.rowHeight + TABLE.groupGap
const bars = Array.from({ length: 5 }, (_, i) => {
  let x = 12
  return [16, ...COLS].map((w, j) => {
    const width = j ? 4 * Math.round(w * (0.55 + ((i * 7 + (j - 1) * 3) % 5) / 10) / 4) : w
    const start = x
    x += width + 24
    return <rect key={i + "-" + j} x={start} y={i * rowStep + TABLE.groupGap + (TABLE.rowHeight - 16) / 2}
      width={width} height={16} rx={4} />
  })
})
export const SkeletonRows = memo(function SkeletonRows({ count = 24 }: { count?: number }) {
  const id = useId().replaceAll(":", "")
  return (
    <div aria-busy="true" aria-label="불러오는 중">
      <svg aria-hidden="true" width="100%" height={count * rowStep}>
        <defs>
          <pattern id={id + "-stripes"} patternUnits="userSpaceOnUse" width="100%" height={rowStep * 2}>
            <rect y={rowStep + TABLE.groupGap} width="100%" height={TABLE.rowHeight} rx={8} fill="var(--row-stripe)" />
          </pattern>
          <pattern id={id + "-bars"} patternUnits="userSpaceOnUse" width="100%" height={rowStep * 5} fill="var(--field-hover)">
            {bars}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}-stripes)`} />
        <rect width="100%" height="100%" className="motion-safe:animate-pulse" fill={`url(#${id}-bars)`} />
      </svg>
    </div>
  )
})

/** 표 전체 자리표시: 도구 줄 · 열 머리 · 행. */
export function TableSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      <div className="flex h-11 shrink-0 items-center justify-between">
        <Bar w={160} />
        <Bar w={120} />
      </div>
      <div className="flex h-9 shrink-0 items-center gap-6 border-b px-3">
        <Bar w={16} />
        {COLS.map((w, j) => (
          <Bar key={j} w={4 * Math.round(w * 0.6 / 4)} />
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <SkeletonRows count={32} />
      </div>
    </div>
  )
}

/** 작업 영역 자리표시: 표 | 상세 패널. 실제 작업 영역과 같은 저장 폭(whui:workspace)을 쓴다. */
export const WorkspaceSkeleton = memo(function WorkspaceSkeleton({ detail }: { detail: boolean }) {
  const layout = useDefaultLayout({ id: "whui:workspace", storage: localStorage })
  const saved = layout.defaultLayout?.detail
  if (!detail || saved === 0) return <TableSkeleton />
  // 대기 중에는 조절할 수 없으므로 실제 패널의 크기 측정·드래그 구독은 표가 붙을 때만 시작한다.
  return (
    <div className="flex h-full gap-2 bg-background">
      <div className="min-w-0 flex-1">
        <TableSkeleton />
      </div>
      <div className="min-w-80 max-w-[720px]" style={{ width: saved ? `calc((100% - 8px) * ${saved / 100})` : 380 }}>
        <SupportPanel as="div" className="flex h-full flex-col gap-related">
          <Bar w={120} className="h-5" />
          <div className="flex gap-3">
            <Bar w={48} className="h-12 rounded-md" />
            <div className="flex flex-1 flex-col gap-2">
              <Bar className="w-4/5" />
              <Bar className="w-3/5" />
            </div>
          </div>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex gap-3">
              <Bar w={64} />
              <Bar className={i % 2 ? "w-1/2" : "w-2/3"} />
            </div>
          ))}
        </SupportPanel>
      </div>
    </div>
  )
})
