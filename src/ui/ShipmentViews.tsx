import { Fragment, type ReactNode, type Ref } from "react"
import { Check, ChevronRight, CheckCircle2, FileSpreadsheet } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { carriers, type Carrier } from "@/lib/carriers"
import type { Assessment } from "@/lib/logen"
import type { Parcel } from "@/lib/split-shipment"
import { cn } from "@/lib/utils"

const steps = ["주문 파일", "택배사 결과", "확인·접수"]

/** current는 0부터. 3이면 모두 마친 상태다. */
export function ShipmentSteps({ current }: { current: number }) {
  return <ol aria-label="송장 등록 단계" className="flex items-center gap-2 px-5 pb-3 text-label">
    {steps.map((title, i) => <Fragment key={title}>
      {!!i && <ChevronRight aria-hidden className="size-3 text-subtle-foreground" />}
      <li aria-current={i === current ? "step" : undefined} className={cn("flex items-center gap-1",
        i === current ? "font-semibold text-foreground" : "text-muted-foreground")}>
        <span className={cn("grid size-4 place-items-center rounded-full tabular-nums",
          i < current ? "bg-success-bg text-success-fg" : i === current ? "bg-primary text-primary-foreground" : "bg-muted")}>
          {i < current ? <Check className="size-3" /> : i + 1}
        </span>
        {title}
      </li>
    </Fragment>)}
  </ol>
}

const sources: Record<Carrier, string> = {
  "CJ대한통운": "CJ에서 송장을 출력한 뒤 파일접수 상세내역을 내려받으세요.",
  "로젠택배": "로젠 주문등록에서 하루치 출력완료 내역을 내려받으세요.",
}

export function ShipmentDrop({ carrier, busy, pick, drop, inputRef }: {
  carrier?: Carrier; busy: boolean; pick: (files: FileList | null, trusted: boolean) => void
  drop: (files: FileList, trusted: boolean) => void; inputRef: Ref<HTMLInputElement>
}) {
  return <>
    <input ref={inputRef} type="file" accept=".xlsx" className="hidden" disabled={busy}
      onChange={e => { pick(e.currentTarget.files, e.nativeEvent.isTrusted); e.currentTarget.value = "" }} />
    <Button variant="outline" type="button" disabled={busy} className="h-auto w-full flex-col rounded-lg bg-field px-4 py-8 whitespace-normal"
      onClick={e => (e.currentTarget.previousElementSibling as HTMLInputElement).click()} onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); drop(e.dataTransfer.files, e.nativeEvent.isTrusted) }}>
      <FileSpreadsheet className="mb-1 size-8 text-success-fg" />
      <strong className="text-title">{carrier ? carriers[carrier].resultName : "플레이오토 CJ·로젠 주문 파일"}을 놓으세요</strong>
      <span className="font-normal text-muted-foreground">또는 클릭해서 엑셀 파일 선택 (.xlsx)</span>
    </Button>
    <p className="mt-3 text-table text-muted-foreground">{carrier ? sources[carrier] + " 이름·전화번호·주소를 함께 비교하며 기존 송장은 덮어쓰지 않습니다."
      : "플레이오토에서 내려받은 원본 주문 파일을 먼저 넣으세요."}</p>
  </>
}

export function AutoSubmit({ checked, busy, logen, change }: { checked: boolean; busy: boolean; logen: boolean; change: (value: boolean) => void }) {
  return <label className="face-panel mt-3 flex items-start gap-3 rounded-lg bg-background p-3">
    <Checkbox className="mt-1" checked={checked} disabled={busy} onCheckedChange={v => change(v === true)} />
    <span>
      <span className="block">{logen ? "모든 묶음이 정확히 일치하면 바로 접수" : "송장과 묶음이 모두 일대일로 일치하면 바로 접수"}</span>
      <span className="block text-table text-muted-foreground">{checked ? "검토 화면 없이 접수합니다. 확인하고 접수하려면 선택을 해제하세요." : "연결 결과를 확인한 뒤 직접 접수합니다."}</span>
    </span>
  </label>
}

export function ShipmentRounds({ rounds, busy, reset, choose }: {
  rounds: Assessment[]; busy: boolean; reset: () => void; choose: (item: Assessment, trusted: boolean) => void
}) {
  return <>
    <div className="mb-3 flex items-center justify-between gap-3">
      <b>이번 주문을 출력한 차수를 선택하세요</b>
      <Button size="sm" variant="outline" disabled={busy} onClick={reset}>파일 변경</Button>
    </div>
    <div className="space-y-2">
      {rounds.map((item, i) => {
        const { round, ids, delay } = item
        const blocked = round.rows.filter(r => r.problem).length
        return <Button key={i} variant="outline" disabled={busy} className="h-auto w-full justify-between gap-3 py-3 text-left"
          onClick={e => choose(item, e.nativeEvent.isTrusted)}>
          <strong className="w-12 shrink-0 text-title">{round.number}차</strong>
          <span className="min-w-0 flex-1">
            <span className="block truncate">{round.file || "파일명 없음"}</span>
            <span className="block truncate text-table font-normal text-muted-foreground">{round.time} 출력
              {Number.isFinite(delay) && (delay < 0 ? " · 주문 파일 생성 전" : " · 주문 파일 생성 " + Math.floor(delay / 60000) + "분 뒤")}
            </span>
          </span>
          <span className="shrink-0 text-right text-table tabular-nums">
            <span className="block">{ids.filter(Boolean).length} / {round.rows.length}건 일치</span>
            {!!blocked && <span className="block text-warning-fg">접수 제외 {blocked}건</span>}
          </span>
          <ChevronRight />
        </Button>
      })}
    </div>
  </>
}

export function ShipmentDone({ title, removed, manual, children }: {
  title: string; removed: string[]; manual: Parcel[]; children?: ReactNode
}) {
  return <div className="space-y-3 pt-3" role="status">
    <div className="flex flex-col items-center gap-2 py-3 text-center">
      <CheckCircle2 className="size-8 text-success-fg" />
      <h3 className="text-title font-semibold">{title}</h3>
      <p className="text-muted-foreground">작업 관리 → 엑셀 작업에서 최종 성공 여부를 확인하세요.</p>
    </div>
    {!!removed.length && <Alert variant="warning">
      <AlertTitle>접수하지 않은 묶음 {removed.length}건 · 따로 처리하세요</AlertTitle>
      <AlertDescription className="tabular-nums">{removed.map(id => <p key={id}>{id}</p>)}</AlertDescription>
    </Alert>}
    {!!manual.length && <Alert variant="warning">
      <AlertTitle>추가 송장은 직접 기록하세요</AlertTitle>
      <AlertDescription className="tabular-nums">{manual.map(p => <p key={p.bundle}>묶음 {p.bundle} · {p.extras.join(", ")}</p>)}</AlertDescription>
    </Alert>}
    {children}
  </div>
}
