/*
 * 데이터를 기다리는 동안의 자리표시. 고정 틀(frame)이 화면을 바꿀 때와 표가 데이터를 불러올 때 쓴다.
 * 자리·크기는 실제 머리말(PageHeader)·표(OrderTable)와 같게 둬서, 데이터가 오면 칸만 바뀌어 보이게 한다.
 */
import { Menu } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, useDefaultLayout } from "@/components/ui/resizable"
import { cn } from "@/lib/utils"
import { openDrawer } from "@/ui/shell/Shell"

export function Bar({ w, className }: { w?: number; className?: string }) {
  return <span className={cn("block h-4 shrink-0 animate-pulse rounded bg-muted", className)} style={w ? { width: w } : undefined} />
}

/** 컨트롤 자리(버튼·입력칸, 32px). */
function Ctl({ w, className }: { w?: number; className?: string }) {
  return <Bar w={w} className={cn("h-8 rounded-md", className)} />
}

/** 머리말 자리표시. 제목과 ☰는 진짜로 그린다(화면을 바꾸자마자 제목이 바뀌어 보이게). */
export function HeaderSkeleton({ title, tabs = false, statuses = false }: { title: string; tabs?: boolean; statuses?: boolean }) {
  return (
    <div className="bg-background text-foreground" aria-busy="true">
      <div className="flex h-12 items-center justify-between gap-4 px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="메뉴 열기" className="-ml-2" onClick={openDrawer}>
            <Menu className="size-5" />
          </Button>
          <h1 className="text-title font-semibold whitespace-nowrap">{title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Ctl w={88} />
          <Ctl w={76} />
        </div>
      </div>
      <div className="mt-1 flex items-center gap-2 px-5">
        <Ctl w={72} />
        <Ctl w={96} />
        <Ctl className="flex-1" />
        <Ctl w={96} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 px-5">
        <div className="flex items-center gap-2">
          <Ctl w={111} />
          <Ctl w={222} />
          {Array.from({ length: 7 }, (_, i) => (
            <Bar key={i} w={40} className="h-7 rounded-md" />
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Ctl w={90} />
          <Ctl w={105} />
        </div>
      </div>
      <div className="mt-4 h-px bg-border" />
      {/* 구분선 아래는 왼쪽 유형 탭, 오른쪽 상태(PageHeader와 같게). */}
      {(tabs || statuses) && (
        <div className={cn("flex flex-wrap-reverse justify-between gap-x-6 gap-y-1 px-5",
          tabs ? "pt-2 [@media(height<800px)]:pt-0" : "py-2 [@media(height<800px)]:py-0")}>
          {tabs && (
            <div className="flex h-9 items-center gap-6">
              {Array.from({ length: 4 }, (_, i) => <Bar key={i} w={72} />)}
            </div>
          )}
          {statuses && (
            <div className="flex items-center gap-1 py-1">
              {Array.from({ length: 6 }, (_, i) => <Bar key={i} w={72} className="h-7 rounded-md" />)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** 열마다 다른 폭(실제 표처럼 보이게). */
const COLS = [64, 40, 120, 88, 88, 110, 72, 220, 120, 56, 160]

/** 표 본문 행 자리표시(행 높이 36px, 실제 표와 같음). */
export function SkeletonRows({ count = 24 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="불러오는 중">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex h-9 items-center gap-6 border-b border-border/60 px-3">
          <Bar w={16} />
          {COLS.map((w, j) => (
            <Bar key={j} w={Math.round(w * (0.55 + ((i * 7 + j * 3) % 5) / 10))} />
          ))}
        </div>
      ))}
    </div>
  )
}

/** 표 전체 자리표시: 도구 줄 · 열 머리 · 행. */
export function TableSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      <div className="flex h-11 shrink-0 items-center justify-between border-b px-3">
        <Bar w={160} />
        <Bar w={120} />
      </div>
      <div className="flex h-9 shrink-0 items-center gap-6 border-b bg-muted/40 px-3">
        <Bar w={16} />
        {COLS.map((w, j) => (
          <Bar key={j} w={Math.round(w * 0.6)} />
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <SkeletonRows count={32} />
      </div>
    </div>
  )
}

/** 작업 영역 자리표시: 표 | 상세 패널. 실제 작업 영역과 같은 저장 폭(whui:workspace)을 쓴다. */
export function WorkspaceSkeleton({ detail }: { detail: boolean }) {
  const layout = useDefaultLayout({ id: "whui:workspace", storage: localStorage })
  if (!detail) return <TableSkeleton />
  return (
    <ResizablePanelGroup id="whui-workspace" orientation="horizontal" defaultLayout={layout.defaultLayout} className="bg-background">
      <ResizablePanel id="table" minSize={480}>
        <TableSkeleton />
      </ResizablePanel>
      <ResizableHandle disabled />
      <ResizablePanel id="detail" defaultSize={380} minSize={320} maxSize={720} collapsible collapsedSize={0}>
        <div className="flex h-full flex-col gap-3 p-4">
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
        </div>
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
