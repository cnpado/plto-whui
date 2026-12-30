import { Children, type ReactNode, type RefObject } from "react"
import { CircleCheck, Undo2 } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { FloatingBar, type BarPosition } from "@/components/ui/floating-bar"
import { ask } from "@/lib/ask"
import { revertQuestion } from "@/lib/confirmation-questions"
import { formatCount } from "@/lib/utils"

type EditActions = {
  cells: number
  items: number
  outside?: number
  reviewOnly?: boolean
  busy: boolean
  blocked: boolean
  review: RefObject<HTMLButtonElement | null>
  open: () => void
  revert: () => void
  check?: { count: number; detail?: string; busy: boolean; reload: () => void }
}

type Props = BarPosition & {
  kind: "주문" | "상품"
  actions?: EditActions
  result?: { done: number; issues: string[]; details?: () => void; close?: () => void } | null
  children?: ReactNode
}

/** 한 표에는 하나만 띄워 실제로 가린 높이를 잰다. 저장 완료와 남은 초안이 함께 있을 수 있다. */
export function SheetEditBar({ bottom, onSpace, kind, actions, result, children }: Props) {
  const notes = Children.toArray(children)
  if (!actions && !result && !notes.length) return null
  const unit = kind === "주문" ? "건" : "개"
  const success = !actions && !notes.length && result && result.done > 0 && !result.issues.length
  return <FloatingBar bottom={bottom} onSpace={onSpace}
    className={success ? "border-success-line bg-success-bg text-success-fg" : "border-warning-line bg-warning-bg text-warning-fg"}>
    <div className="flex min-w-0 flex-col gap-1 py-1">
      {result && <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-auto space-y-1">
          {result.done > 0 && <p className="flex items-center gap-2 py-1">
            <CircleCheck className="size-4 shrink-0" />{kind} {formatCount(result.done)}{unit}의 저장을 확인했습니다.
          </p>}
          {!!result.issues.length && <div className="max-h-24 overflow-y-auto overscroll-contain py-1 text-table [overflow-wrap:anywhere]">
            {result.issues.map((message, i) => <p key={i}>{message}</p>)}
          </div>}
        </div>
        {result.details && <Button variant="ghost" size="sm" className="text-current" onClick={result.details}>결과 보기</Button>}
        {result.close && <Button variant="ghost" size="sm" className="text-current" onClick={result.close}>닫기</Button>}
      </div>}
      {actions?.check && <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>저장 미확인 · {kind} <b className="font-semibold">{formatCount(actions.check.count)}</b>{unit}</span>
        {actions.check.detail && <span className="min-w-0 max-w-64 truncate text-label" title={actions.check.detail}>{actions.check.detail}</span>}
        <Button ref={actions.items ? undefined : actions.review} size="sm" loading={actions.check.busy} className="ml-auto"
          variant={actions.items ? "outline" : "default"} disabled={actions.blocked || actions.busy} onClick={actions.check.reload}>저장 결과 확인</Button>
      </div>}
      {actions && actions.items > 0 && <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="size-2 shrink-0 rounded-full bg-warning" />
        <span className="tabular-nums">
          저장하지 않은 수정 <b className="font-semibold">{formatCount(actions.cells)}</b>칸 · {kind} <b className="font-semibold">{formatCount(actions.items)}</b>{unit}
          {!!actions.outside && ` · 현재 페이지 밖 ${formatCount(actions.outside)}${unit}`}
        </span>
        <div className="ml-auto flex items-center gap-1 pl-2">
          <Button variant="ghost" size="sm" className="text-warning-fg hover:bg-warning-bg-hover" disabled={actions.busy}
            onClick={async () => {
              if (await ask(revertQuestion(kind, actions.cells, actions.items, actions.check?.count))) actions.revert()
            }}>
            <Undo2 /> 모두 되돌리기
          </Button>
          <Button size="sm" ref={actions.review} disabled={actions.blocked || actions.busy}
            aria-keyshortcuts="Control+s" title="저장 내용 확인 (Ctrl+S)" onClick={actions.open}>
            {actions.reviewOnly ? "수정 내역" : "저장"} <kbd className="text-caption opacity-75">Ctrl+S</kbd>
          </Button>
        </div>
      </div>}
      {notes}
    </div>
  </FloatingBar>
}
