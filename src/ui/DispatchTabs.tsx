/*
 * 출고 탭: 통합 출고 관리의 표 카드 안 맨 윗줄. 상품 관리의 유형 탭과 같은 라인 탭을 쓴다.
 * 저장한 조건마다 탭 하나이며 추가·수정·삭제만 한다. 수정과 삭제는 지금 보는 탭에 적용한다.
 */
import { Pencil, Plus, Trash2 } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn, formatCount } from "@/lib/utils"

export type DispatchTab = {
  id: string; name: string; count: number
  /** 사용자가 만든 탭 */
  saved?: boolean
  /** 확인이 필요한 주문을 모은 탭 */
  alert?: boolean
}

// 「전체」의 id는 빈 값이라 고르지 않은 상태와 구분되도록 바꿔 쓴다.
const ALL = "all"

export function DispatchTabs({ tabs, value, pending, select, add, edit, remove }: {
  tabs: DispatchTab[]; value: string; pending: boolean
  select: (id: string) => void; add: () => void
  /** 저장한 탭을 보고 있을 때만 있다. */
  edit?: () => void; remove?: () => void
}) {
  const name = tabs.find(t => t.id === value)?.name
  return <div className="flex min-w-0 items-center gap-2">
    <ToggleGroup type="single" variant="line" aria-label="출고 탭" className="w-auto min-w-0 shrink"
      value={value || ALL} onValueChange={v => { if (v) select(v === ALL ? "" : v) }}>
      {tabs.map(t => <ToggleGroupItem key={t.id} value={t.id || ALL}>
        <span className="max-w-48 truncate" title={t.name}>{t.name}</span>
        <span className={cn("font-medium tabular-nums", t.alert && t.count && !pending ? "text-warning-fg" : t.count && !pending ? "text-muted-foreground" : "text-subtle-foreground")}>
          {pending ? "–" : formatCount(t.count)}
        </span>
      </ToggleGroupItem>)}
    </ToggleGroup>
    <Button variant="ghost" size="sm" className="shrink-0" onClick={add}><Plus/>탭 추가</Button>
    {edit && remove && <div className="ml-auto flex shrink-0 items-center gap-1">
      <Button variant="ghost" size="icon-sm" title="탭 수정" aria-label={name + " 탭 수정"} onClick={edit}><Pencil/></Button>
      <Button variant="ghost" size="icon-sm" title="탭 삭제" aria-label={name + " 탭 삭제"} onClick={remove}><Trash2/></Button>
    </div>}
  </div>
}
