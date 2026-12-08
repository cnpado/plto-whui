/*
 * 표 설정: 도구 줄 오른쪽 톱니 아이콘 → 창. 강조 규칙(주문수량, 배송방법)과 배송 배지 그림 표시.
 * 값은 바로 적용·저장한다(lib/table-settings).
 */
import { useState, type ReactNode } from "react"
import { Plus, Settings2, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { resetTableSettings, setTableSettings, useTableSettings } from "@/lib/table-settings"
import { popoverStop } from "@/ui/HeaderFilter"

/** 강조된 값: danger 색조 칩(표 칸과 상세 패널이 같이 쓴다). */
export function Emphasis({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 max-w-full items-center truncate rounded border border-danger-line bg-danger-bg px-1.5 text-label font-semibold text-danger-fg tabular-nums",
        className,
      )}
    >
      {children}
    </span>
  )
}

export function TableSettingsButton() {
  const s = useTableSettings()
  const [draft, setDraft] = useState("")
  const addMethod = () => {
    const v = draft.trim()
    if (v && !s.shipMethods.includes(v)) setTableSettings({ shipMethods: [...s.shipMethods, v] })
    setDraft("")
  }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground data-[state=open]:bg-accent" title="표 설정" aria-label="표 설정">
          <Settings2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0 text-table text-foreground" {...popoverStop}>
        <div className="flex h-10 items-center justify-between border-b px-3">
          <p className="text-label font-semibold">표 설정</p>
          <Button variant="ghost" size="xs" className="text-muted-foreground" onClick={resetTableSettings}>
            기본값
          </Button>
        </div>
        <div className="flex flex-col gap-3 p-3">
          <p className="text-caption text-muted-foreground">강조 규칙 · 맞는 칸을 <Emphasis>빨간 칩</Emphasis>으로 보입니다</p>

          <label className="flex items-center gap-2">
            <Checkbox checked={s.qtyOn} onCheckedChange={(v) => setTableSettings({ qtyOn: v === true })} />
            <span>주문수량이</span>
            <Input
              type="number"
              min={0}
              value={s.qtyOver}
              disabled={!s.qtyOn}
              onChange={(e) => setTableSettings({ qtyOver: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
              className="h-7 w-14 px-2 text-center tabular-nums"
              aria-label="이 수량보다 많으면 강조"
            />
            <span>개보다 많으면</span>
          </label>

          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2">
              <Checkbox checked={s.shipOn} onCheckedChange={(v) => setTableSettings({ shipOn: v === true })} />
              <span>배송방법이 다음 중 하나면</span>
            </label>
            <div className={cn("ml-6 flex flex-wrap items-center gap-1", !s.shipOn && "pointer-events-none opacity-50")}>
              {s.shipMethods.map((m) => (
                <span key={m} className="inline-flex h-6 items-center gap-0.5 rounded bg-field pr-0.5 pl-2 text-label">
                  {m}
                  <button
                    type="button"
                    aria-label={`${m} 빼기`}
                    className="grid size-5 cursor-pointer place-items-center rounded text-muted-foreground hover:bg-field-hover hover:text-foreground"
                    onClick={() => setTableSettings({ shipMethods: s.shipMethods.filter((x) => x !== m) })}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <span className="inline-flex items-center gap-1">
                <Input
                  value={draft}
                  placeholder="추가"
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      addMethod()
                    }
                  }}
                  className="h-6 w-20 px-2 text-label"
                  aria-label="강조할 배송방법 추가"
                />
                <Button variant="ghost" size="icon-xs" aria-label="추가" onClick={addMethod} disabled={!draft.trim()}>
                  <Plus />
                </Button>
              </span>
            </div>
          </div>

          <div className="-mx-3 border-t" />
          <label className="flex items-center gap-2">
            <Checkbox checked={s.badgeImgOn} onCheckedChange={(v) => setTableSettings({ badgeImgOn: v === true })} />
            <span>상품명 앞 배송 배지 그림 보이기</span>
          </label>
          <p className="-mt-2 ml-6 text-caption text-muted-foreground">슈팅배송·오늘출발처럼 쇼핑몰이 붙인 그림</p>
        </div>
      </PopoverContent>
    </Popover>
  )
}
