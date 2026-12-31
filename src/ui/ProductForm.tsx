/** 상품 수정 창의 머리말, 구역 목록, 바뀐 항목 안내. 입력칸은 플토 양식이 그린다(bridge/product-form.ts). */
import { SupportPanel } from "@/components/ui/panel"
import { CircleAlert } from "@/components/icons"
import { type ReactNode } from "react"
import type { ProductView } from "@/bridge/product-form"
import type { SkuGap } from "@/bridge/sku-check"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { ListButton } from "@/components/ui/list-button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { toneDot } from "./tone"

export function ProductHeader({ view, image }: { view: ProductView; image: string }) {
  const facts = [view.shop, view.code, view.shopNo && `상품코드 ${view.shopNo}`].filter(Boolean)
  // 새로 등록할 때는 화면 이름을 제목으로 두고, 적은 상품명은 아래에 보인다.
  if (view.title) return <div className="min-w-0 py-1">
    <h1 className="truncate type-title">{view.title}</h1>
    <p className="truncate text-table text-muted-foreground">{[view.name, ...facts].filter(Boolean).join(" · ") || "상품명을 아직 적지 않았습니다."}</p>
  </div>
  return <div className="flex min-w-0 items-center gap-3 py-1">
    {image
      ? <img src={image} alt="" className="size-10 shrink-0 rounded-md border object-cover" />
      : <span aria-hidden className="size-10 shrink-0 rounded-md bg-field" />}
    <div className="min-w-0">
      <h1 className="truncate type-title" title={view.name}>{view.name || "이름 없는 상품"}</h1>
      <p className="flex min-w-0 items-center gap-2 text-table text-muted-foreground">
        <Badge>{view.kind}</Badge>
        {view.status && <span className="flex shrink-0 items-center gap-1 text-foreground">
          <span aria-hidden className={cn("size-2 rounded-full", toneDot[view.tone ?? "muted"])} />{view.status}
        </span>}
        <span className="truncate" title={facts.join(" · ")}>{facts.join(" · ")}</span>
      </p>
    </div>
  </div>
}

export type NavItem = { id: string; label: string; problem?: boolean; changed?: boolean; mark?: ReactNode; disabled?: boolean }

export function ProductNav({ groups, current, onSelect }: { groups: NavItem[][]; current: string; onSelect(id: string): void }) {
  return <SupportPanel as="nav" layout="edge" aria-label="상품 정보 구역" className="flex flex-col gap-1">
    {groups.map((items, i) => <div key={i} className={cn("flex flex-col gap-1", i > 0 && "mt-2 border-t pt-3")}>
      {items.map(({ id, label, problem, changed, mark, disabled }) =>
        <ListButton key={id} disabled={disabled} selected={id === current} picked={id === current}
          aria-current={id === current ? "true" : undefined} onClick={() => onSelect(id)}
          className="h-8 px-3 text-body has-[>svg]:px-3">
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {mark}
          {problem ? <CircleAlert role="img" aria-label="확인할 항목 있음" className="text-danger-fg" />
            : changed && <span className="text-label font-normal text-muted-foreground">수정</span>}
        </ListButton>)}
    </div>)}
  </SupportPanel>
}

/** 새 상품을 등록하는 단계. 앞 단계를 마치기 전에는 다음 단계를 열 수 없다. */
export function ProductSteps({ steps, tab, invalid, locked, onSelect, children }: {
  steps: readonly { tab: number; label: string }[]
  tab: number
  /** 확인할 항목이 있는 단계 */
  invalid: readonly number[]
  locked: boolean
  onSelect(tab: number): void
  children?: ReactNode
}) {
  return <div className="flex items-center border-b border-table-line pr-3 pl-2">
    <ToggleGroup type="single" variant="line" aria-label="등록 단계" className="min-w-0 flex-1" value={String(tab)} onValueChange={(v) => { if (v) onSelect(Number(v)) }}>
      {steps.map((step) => <ToggleGroupItem key={step.tab} value={String(step.tab)} disabled={locked && step.tab !== tab}>
        {step.label}
        {invalid.includes(step.tab) && <CircleAlert role="img" aria-label="확인할 항목 있음" className="size-4 text-danger-fg" />}
      </ToggleGroupItem>)}
    </ToggleGroup>
    {children}
  </div>
}

const SHOWN_GAPS = 3
const skuName = ({ code, name }: { code: string; name: string }) => name ? `${name} (${code})` : code
/** 옵션·SKU 구역 맨 위의 안내. 마스터상품과 같은 SKU상품을 연결하면 저장 전에도 사라진다. */
/** 옵션을 고르거나 바꿀 수 없는 이유. 고칠 문제가 아니라 참고할 내용이라 회색 글로 둔다. */
export function OptionLimits({ limits }: { limits: readonly string[] }) {
  return limits.map((text) => <p key={text} className="mb-3 break-keep text-table text-muted-foreground">{text}</p>)
}

export function SkuGapAlert({ gaps }: { gaps: readonly SkuGap[] }) {
  if (!gaps.length) return null
  const rest = gaps.length - SHOWN_GAPS
  return <Alert variant="warning" className="mb-4 gap-y-2">
    <AlertTitle>마스터상품과 다른 SKU상품이 연결되어 있습니다</AlertTitle>
    <AlertDescription className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {gaps.slice(0, SHOWN_GAPS).map((gap) => <li key={gap.option + gap.code}>
          {gap.option && <p className="font-medium">{gap.option}</p>}
          <p>지금 연결: {skuName(gap)}</p>
          <p>마스터상품: {gap.master ? skuName(gap.master) : "이 SKU상품이 없습니다."}</p>
        </li>)}
      </ul>
      {rest > 0 && <p>외 {rest}개 옵션도 다릅니다.</p>}
      <p>주문이 들어오면 지금 연결된 상품이 출고됩니다. 일부러 다르게 둔 것이 아니면 SKU코드 옆 돋보기로 다시 연결하세요.</p>
    </AlertDescription>
  </Alert>
}

const SHOWN_LABELS = 3
/** 창 아래에서 무엇을 고쳤는지 알려 준다. 버튼으로 연 창에서 바꾼 값은 이름을 알 수 없어 넣지 않는다. */
export function ChangeSummary({ labels, note }: { labels: string[]; note?: string }) {
  // 할 수 없는 이유처럼 알릴 말이 있으면 그것을 먼저 보인다. 줄바꿈이 든 플토 문구는 한 줄로 잇는다.
  if (note) return <p role="status" className="min-w-0 flex-1 truncate text-table text-muted-foreground" title={note}>{note.replace(/\s+/g, " ")}</p>
  const rest = labels.length - SHOWN_LABELS
  return <p role="status" className="min-w-0 flex-1 truncate text-table text-muted-foreground" title={labels.join(", ")}>
    {labels.length > 0 && <>수정한 항목 <span className="font-medium text-foreground">{labels.slice(0, SHOWN_LABELS).join(", ")}</span>
      {rest > 0 && ` 외 ${rest}개`}</>}
  </p>
}
