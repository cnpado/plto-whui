/*
 * 우측 상세 패널. 표에서 마지막으로 누른(클릭·체크·우클릭) 주문의 처리용 정보와 메모를 보인다.
 *
 * - 작업 영역(Workspace)의 오른쪽 Resizable 칸에 들어간다. 폭·접기는 그쪽이 맡는다.
 * - 안은 위(주문 정보)·아래(메모·로그) 두 칸으로 나누고 사이 선을 끌어 비율을 바꾼다.
 * - 위 칸은 ERP 왼쪽 「요약」 탭(leftContentSummary)과 같은 데이터·구성: 같은 묶음 상품별(이미지·상품명·옵션·수량·SKU·쇼핑몰·주문번호…),
 *   그다음 주문 한 번 값(주문자·수령자·주소·금액·택배). 주문금액은 ERP와 같은 권한 조건으로만 보인다. 상태 배지는 표 셀 렌더러로 그린다.
 * - 메모 조회와 등록은 ERP 메모 서비스를 사용한다.
 */
import { useState, useSyncExternalStore, type ReactNode } from "react"
import { summaryEditor, summaryRows, summaryStatuses, productSummary, deliverySummary } from "@/bridge/grid-summary"
import { activitySource } from "@/bridge/grid-activity"
import { rowMemoLevel } from "@/bridge/grid-memo"
import { useMemoFlags } from "@/bridge/memo-flags"
import type { ErpGrid, ErpRow } from "@/bridge/erp-grid"
import type { EditStore } from "@/bridge/order-edit"
import { applyEdit } from "@/bridge/grid-edit"
import { SupportPanel } from "@/components/ui/panel"
import { EmptyMessage } from "@/components/ui/empty-message"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup, useDefaultLayout } from "@/components/ui/resizable"
import { MEMO_LEVEL_LABEL } from "@/lib/activity"
import { stopMark } from "@/lib/claims"
import type { EditRequest } from "@/lib/editor"
import { useTableSettings } from "@/lib/table-settings"
import { cn } from "@/lib/utils"
import { Memos } from "./ActivityPanel"
import { CellContent } from "./Cell"
import { CellEditor } from "./CellEditor"
import { StopAlert, useClaimStops } from "./ClaimStop"
import { Summary, SummaryRows } from "./EditRow"
import { MemoIcon } from "./MemoImportant"
import { PanelHeader } from "./PanelHeader"
import { StatusBadge } from "./StatusBadge"

function SectionBlock({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="face-card @container/summary mx-2 mb-2 rounded-lg bg-background p-3">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="type-section">{title}</h3>
        {aside && <div className="ml-auto flex items-center gap-1">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

function observeHeight(notify: () => void) {
  window.addEventListener("resize", notify)
  return () => window.removeEventListener("resize", notify)
}

function detailMode() {
  return window.innerHeight < 650 ? "tabs" : window.innerHeight < 800 ? "compact" : "normal"
}

const emptyVersion = () => 0
const noSubscription = () => () => {}

export function DetailPanel({
  section,
  onSection,
  grid,
  store,
  uniq,
  fallback,
  onCollapse,
}: {
  grid: ErpGrid
  store: EditStore
  uniq: string | null
  fallback: ErpRow | null
  section: "info" | "memo" | "log"
  onSection: (section: "info" | "memo" | "log") => void
  /** 패널 접기(작업 영역의 Resizable 칸을 접는다) */
  onCollapse: () => void
}) {
  const hasOrder = uniq !== null || !!fallback
  useSyncExternalStore(hasOrder ? store.subscribe : noSubscription, hasOrder ? store.getVersion : emptyVersion)
  const [editing, setEditing] = useState<{ req: EditRequest; row: ErpRow } | null>(null)
  const edit = summaryEditor(grid, store, hasOrder ? grid.orderEditUnsupported() : null, setEditing)
  // 주문을 처음 누르기 전에는 빈 패널에서 표 전체를 다시 읽지 않는다.
  useSyncExternalStore(hasOrder ? grid.subscribe : noSubscription, hasOrder ? grid.getVersion : emptyVersion)
  const mode = useSyncExternalStore(observeHeight, detailMode)
  const tabs = mode === "tabs"
  const split = useDefaultLayout({ id: "whui:detail-split", storage: localStorage })

  const rows = hasOrder ? grid.snapshot().rows : []
  const settings = useTableSettings()
  const { row, bundle, stale } = summaryRows(rows, uniq, fallback)
  const flags = useMemoFlags()
  const memoLevel = row && rowMemoLevel(flags, row)
  const stops = useClaimStops()
  const stop = row && stopMark(row.entity, stops)

  return (
    <SupportPanel layout="list" className="flex h-full min-h-0 flex-col" aria-label="주문 상세" data-whui-area="주문 상세">
      <PanelHeader<"info" | "memo" | "log"> title="주문 상세" value={section} onChange={onSection} onCollapse={onCollapse}
        tabs={tabs && row ? [
          { id: "info", label: "주문 정보" },
          { id: "memo", label: "메모", indicator: memoLevel && <MemoIcon level={memoLevel} label={"메모 · " + MEMO_LEVEL_LABEL[memoLevel]}/> },
          { id: "log", label: "로그" },
        ] : []}>
        {stale && (
          <StatusBadge tone="warning">
            이 페이지에 없음
          </StatusBadge>
        )}
      </PanelHeader>

      {!row ? (
        <EmptyMessage className="m-auto p-panel">표에서 주문을 누르면 처리에 필요한 정보와 메모, 로그가 여기에 나옵니다.</EmptyMessage>
      ) : (
        // 위: 주문 정보 / 아래: 메모·로그. 사이 선을 끌어 나눈다(나눈 비율은 기억).
        <ResizablePanelGroup orientation="vertical" id="whui-detail-split" defaultLayout={split.defaultLayout} onLayoutChanged={mode === "normal" ? split.onLayoutChanged : undefined} className={cn("min-h-0 flex-1",
            tabs && "[&>[data-panel]]:flex-1!",
            tabs && (section === "info" ? "[&>#memo]:hidden!" : "[&>#info]:hidden!")
          )}>
          <ResizablePanel id="info" defaultSize={mode === "compact" ? "50" : "60"} minSize={mode === "compact" ? 100 : 120}>
            <div className="h-full overflow-y-auto overscroll-contain">
              {stop && <div className="px-4 pb-3"><StopAlert mark={stop} /></div>}
              {/* 처리 상태 배지(상태·출고불가 사유·매칭) */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-2 empty:hidden">
                {summaryStatuses(grid, row, settings.badgeImgOn).map(({ title, long, value }, index) =>
                  <span key={index} className={cn("inline-flex min-w-0 items-center gap-1 text-label", long && "text-muted-foreground [overflow-wrap:anywhere]")} title={title}>
                    <CellContent value={value} />
                  </span>
                )}
              </div>
              {/* ERP 요약 탭과 같은 구성: 이 주문과 같은 묶음 상품, 그다음 주문 한 번 값 */}
              <SectionBlock title={bundle.length > 1 ? `상품 · 묶음 ${bundle.length}건` : "상품"}>
                <div className="divide-y divide-table-line">
                  {bundle.map((r, i) => <Summary key={r.uid} block={productSummary(r, settings, edit, i === 0)} />)}
                </div>
              </SectionBlock>
              <SectionBlock title="주문·배송">
                <SummaryRows fields={deliverySummary(grid, row, settings, edit)} />
              </SectionBlock>
            </div>
          </ResizablePanel>
          <ResizableHandle className={tabs ? "hidden!" : undefined} />
          <ResizablePanel id="memo" defaultSize={mode === "compact" ? "50" : "40"} minSize={mode === "compact" ? 212 : 180}>
            <div className="face-card mx-2 h-[calc(100%-8px)] overflow-hidden rounded-lg bg-background">
              <Memos log={section === "log"} setLog={tabs ? undefined : value => onSection(value ? "log" : "memo")} key={grid.gridEl.id} source={activitySource(grid, row)} />
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      )}
      {editing && (
        <CellEditor
          req={editing.req}
          searchAddress={(keyword, page) => grid.searchAddress(keyword, page)}
          onCancel={() => setEditing(null)}
          onApply={(values) => {
            applyEdit(store, grid.snapshot().rows.map((x) => x.entity), editing.row.entity, values)
            setEditing(null)
          }}
        />
      )}
    </SupportPanel>
  )
}
