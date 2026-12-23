import { ListButton } from "@/components/ui/list-button"
/*
 * 표 설정: 도구 줄 오른쪽 톱니 아이콘 → 창. 노출 항목(ERP 「노출항목설정」), 데이터 정렬(ERP 「데이터 정렬」), 강조 규칙(주문수량, 배송방법)과 배송 배지 그림 표시.
 * 강조·배지 값은 바로 적용·저장한다(lib/table-settings). 주문은 공통 열 설정을 사용하고 나머지는 ERP 설정 창을 연다.
 */
import { useState, type ReactNode } from "react"
import { ArrowUpDown, ChevronRight, Columns3, Plus, Settings2, X, type LucideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyMessage } from "@/components/ui/empty-message"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { resetTableSettings, setTableSettings, useTableSettings } from "@/lib/table-settings"
import { popoverStop } from "@/ui/HeaderFilter"
import type { ToolEntry, ToolGroup } from "@/bridge/erp-toolbar"

/** 강조된 값: danger 색조 칩(표 칸과 상세 패널이 같이 쓴다). */
export function Emphasis({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 max-w-full items-center truncate rounded bg-danger-fill px-2 text-label font-semibold text-danger-fg tabular-nums",
        className,
      )}
    >
      {children}
    </span>
  )
}

/** ERP 펼침 목록 항목 중 누를 수 있는 것만 평평하게 */
const flatItems = (items: ToolEntry[]): Extract<ToolEntry, { kind: "item" }>[] =>
  items.flatMap((e) => (e.kind === "item" ? [e] : e.kind === "sub" ? flatItems(e.items) : []))

/**
 * ERP 설정 버튼(노출항목설정·데이터 정렬. 펼침 목록이면 그 항목들)을 창 안에서 누르게 한다.
 * 누르면 표 설정 창을 닫고 ERP 원래 요소를 누른다. ERP가 버튼을 보이지 않으면 이 줄도 없다.
 */
function ErpToolRows({ title, icon: I, groups, onDone }: { title: string; icon: LucideIcon; groups: ToolGroup[]; onDone: () => void }) {
  const rows = groups.flatMap((group) =>
    group.items ? flatItems(group.items).map((e) => ({ label: e.label, el: e.el, disabled: e.disabled })) : [{ label: group.label, el: group.el, disabled: group.disabled }])
  return (
    <div className="flex flex-col gap-1">
      {(rows.length !== 1 || rows[0].label !== title) && <p className="text-label font-medium text-muted-foreground">{title}</p>}
      {!rows.length && <EmptyMessage>설정할 항목이 없습니다.</EmptyMessage>}
      {rows.map((r) => (
        <ListButton
          key={r.label}
          disabled={r.disabled}
          onClick={() => {
            onDone()
            r.el.click()
          }}
          className="-mx-2 h-8 py-0 has-[>svg]:px-2"
        >
          <I className="size-4 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate" title={r.label}>{r.label}</span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </ListButton>
      ))}
    </div>
  )
}

export function TableSettingsButton({ columnSetting, sortTools = [], layoutSettings }: {
  layoutSettings?: ReactNode
  columnSetting?: ToolGroup | null
  /** ERP 「데이터 정렬」처럼 표를 보는 방식만 바꾸는 ERP 버튼. 도구 줄 대신 이 창 안에 둔다. */
  sortTools?: ToolGroup[]
}) {
  const s = useTableSettings()
  const [draft, setDraft] = useState("")
  const [open, setOpen] = useState(false)
  const addMethod = () => {
    const v = draft.trim()
    if (v && !s.shipMethods.includes(v)) setTableSettings({ shipMethods: [...s.shipMethods, v] })
    setDraft("")
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground data-[state=open]:bg-accent" title="표 설정" aria-label="표 설정">
          <Settings2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} className={cn(
        "@container max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain p-0 text-table text-foreground",
        layoutSettings ? "w-[680px]" : "w-80",
      )} {...popoverStop}>
        <div className="sticky top-0 z-20 flex h-11 items-center justify-between bg-popover pr-2 pl-4">
          <p className="panel-heading">표 설정</p>
          <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={resetTableSettings}>
            {layoutSettings ? "강조·배지 초기화" : "기본값"}
          </Button>
        </div>
        <div className={cn("grid items-start gap-4 px-4 pb-4", layoutSettings && "@[620px]:grid-cols-[1fr_296px]")}>
          {layoutSettings}
          <div className="flex min-w-0 flex-col gap-4">
            {!layoutSettings && columnSetting && (
              <ErpToolRows title="노출 항목" icon={Columns3} groups={[columnSetting]} onDone={() => setOpen(false)} />
            )}
            {sortTools.length > 0 && (
              <ErpToolRows title="데이터 정렬" icon={ArrowUpDown} groups={sortTools} onDone={() => setOpen(false)} />
            )}
            <section aria-label="강조 규칙" className="face-panel flex flex-col gap-3 rounded-lg bg-background p-3">
              <p className="flex items-center justify-between gap-2 font-semibold">강조 규칙 <Emphasis>빨간 칩</Emphasis></p>
              <label className="flex items-center gap-2">
                <Checkbox checked={s.qtyOn} onCheckedChange={(v) => setTableSettings({ qtyOn: v === true })} />
                <span>주문수량</span>
                <Input
                  type="number"
                  min={0}
                  value={s.qtyOver}
                  disabled={!s.qtyOn}
                  onChange={(e) => setTableSettings({ qtyOver: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                  className="h-7 w-14 px-2 text-center tabular-nums"
                  aria-label="이 수량보다 많으면 강조"
                />
                <span>개 초과</span>
              </label>

              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2">
                  <Checkbox checked={s.shipOn} onCheckedChange={(v) => setTableSettings({ shipOn: v === true })} />
                  <span>배송방법</span>
                </label>
                <div className={cn("ml-6 flex flex-wrap items-center gap-1", !s.shipOn && "pointer-events-none opacity-50")}>
                  {s.shipMethods.map((m) => (
                    <span key={m} className="inline-flex h-6 max-w-full items-center gap-1 rounded bg-card pr-1 pl-2 text-label">
                      <span className="truncate" title={m}>{m}</span>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        disabled={!s.shipOn}
                        aria-label={`${m} 빼기`}
                        className="size-5 rounded text-muted-foreground hover:bg-field-hover hover:text-foreground disabled:opacity-100"
                        onClick={() => setTableSettings({ shipMethods: s.shipMethods.filter((x) => x !== m) })}
                      >
                        <X className="size-3" />
                      </Button>
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1">
                    <Input
                      disabled={!s.shipOn}
                      value={draft}
                      placeholder="추가"
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                          e.preventDefault()
                          addMethod()
                        }
                      }}
                      className="h-6 w-20 px-2 text-label disabled:opacity-100"
                      aria-label="강조할 배송방법 추가"
                    />
                    <Button variant="ghost" size="icon-xs" aria-label="추가" onClick={addMethod} disabled={!s.shipOn || !draft.trim()} className={cn(!s.shipOn && "disabled:opacity-100")}>
                      <Plus />
                    </Button>
                  </span>
                </div>
              </div>
            </section>
            <label className="flex items-center gap-2">
              <Checkbox checked={s.badgeImgOn} onCheckedChange={(v) => setTableSettings({ badgeImgOn: v === true })} />
              <span>상품명 앞에 배송 배지 표시</span>
            </label>
            <p className="-mt-3 ml-6 text-label text-muted-foreground">슈팅배송, 오늘출발 등</p>
            {layoutSettings && <section>
              <label className="flex items-center gap-2">
                <Checkbox checked={s.logenQuantity} onCheckedChange={v => setTableSettings({ logenQuantity: v === true })} />
                <span>로젠택배 합포장 수량 자동 보정</span>
              </label>
              <p className="mt-1 ml-6 text-label text-muted-foreground">선택 주문과 대조해 엑셀에서 빠진 동일 상품 수량을 채웁니다.</p>
            </section>}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
