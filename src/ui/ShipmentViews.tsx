import { useState, type ReactNode, type Ref } from "react"
import { Check, ChevronRight, CircleCheck, FileSpreadsheet, LoaderCircle, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { carriers, type Carrier } from "@/lib/carriers"
import type { Assessment } from "@/lib/logen"
import type { ShipmentIssue } from "@/lib/shipment-issue"
import { cn } from "@/lib/utils"

type OrderFile = { name: string; count: number; bundles: number }

/** 주문 파일과 택배사 결과를 한 줄로 잇는다. 앞 파일이 들어와야 다음 자리가 열린다. */
export function ShipmentFiles({ order, children }: { order?: OrderFile; children: ReactNode }) {
  const slot = (done: boolean, active: boolean, last: boolean, title: string, body: ReactNode) =>
    <li className={cn("relative pl-9", !last && "pb-5")}>
      {!last && <span aria-hidden className="absolute top-6 bottom-0 left-2 border-l-2 border-input" />}
      <span aria-hidden className={cn("absolute top-1 left-0 grid size-5 place-items-center rounded-full text-caption font-semibold tabular-nums",
        done ? "bg-success-fill text-success-fg" : active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
        {done ? <Check className="size-3" /> : last ? 2 : 1}
      </span>
      <h3 className={cn("leading-7", active ? "font-semibold" : "text-muted-foreground")}>{title}</h3>
      {body}
    </li>
  return <ol>
    {slot(!!order, !order, false, "플토 주문 파일", order
      ? <p className="flex gap-3"><span className="min-w-0 flex-1 truncate" title={order.name}>{order.name}</span>
        <span className="shrink-0 text-muted-foreground tabular-nums">묶음 {order.bundles}건</span></p>
      : children)}
    {slot(false, !!order, true, "택배사 결과 파일", order ? children
      : <p className="text-table text-muted-foreground">CJ 파일접수 상세내역 또는 로젠 출력완료 파일</p>)}
  </ol>
}

export function ShipmentDrop({ carrier, busy, load, inputRef }: {
  carrier?: Carrier; busy: boolean; inputRef: Ref<HTMLInputElement>; load: (files: FileList | null, trusted: boolean) => void
}) {
  const [over, setOver] = useState(false)
  return <>
    <input ref={inputRef} type="file" accept=".xlsx" className="hidden" disabled={busy}
      onChange={e => { load(e.currentTarget.files, e.nativeEvent.isTrusted); e.currentTarget.value = "" }} />
    <Button variant="outline" disabled={busy} className={cn("mt-1 h-28 w-full flex-col gap-1 rounded-lg whitespace-normal", over && "bg-brand-soft hover:bg-brand-soft")}
      onClick={e => (e.currentTarget.previousElementSibling as HTMLInputElement).click()}
      onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); load(e.dataTransfer.files, e.nativeEvent.isTrusted) }}>
      {busy ? <LoaderCircle className="size-5 animate-spin text-muted-foreground motion-reduce:animate-none" /> : <FileSpreadsheet className="size-5 text-muted-foreground" />}
      <span className="font-semibold">{busy ? "엑셀을 읽고 있습니다" : carrier ? carriers[carrier].resultName : "CJ·로젠 양식으로 내려받은 주문 엑셀"}</span>
      {!busy && <span className="text-table font-normal text-muted-foreground">끌어 놓거나 눌러서 선택</span>}
    </Button>
  </>
}

export function ShipmentRounds({ rounds, busy, choose }: {
  rounds: Assessment[]; busy: boolean; choose: (item: Assessment, trusted: boolean) => void
}) {
  return <>
    <p className="mb-2 text-table text-muted-foreground">자동으로 정하기 어렵습니다. 이번 주문을 출력한 차수를 고르세요.</p>
    <ul className="divide-y divide-table-line">
      {rounds.map((item, i) => {
        const { round, ids, delay } = item
        const blocked = round.rows.filter(r => r.problem).length
        return <li key={i}><Button variant="ghost" disabled={busy} className="h-auto w-full justify-start gap-4 px-2 py-2 text-left font-normal"
          onClick={e => choose(item, e.nativeEvent.isTrusted)}>
          <strong className="w-10 shrink-0 tabular-nums">{round.number}차</strong>
          <span className="min-w-0 flex-1">
            <span className="block truncate">{round.file || "파일명 없음"}</span>
            <span className="block truncate text-table text-muted-foreground tabular-nums">{round.time} 출력{Number.isFinite(delay) &&
              (delay < 0 ? ", 주문 파일보다 먼저 출력" : ", 주문 파일 생성 " + Math.floor(delay / 60000) + "분 뒤")}</span>
          </span>
          <span className="shrink-0 text-right text-table tabular-nums">
            <span className="block font-medium">{round.rows.length}건 중 {ids.filter(Boolean).length}건 일치</span>
            {!!blocked && <span className="block text-warning-fg">{blocked}건 접수 불가</span>}
          </span>
          <ChevronRight className="text-subtle-foreground" />
        </Button></li>
      })}
    </ul>
  </>
}

const icons = { warning: TriangleAlert, success: CircleCheck, loading: LoaderCircle }
const iconTone = { warning: "text-warning-fg", success: "text-success-fg", loading: "animate-spin text-muted-foreground motion-reduce:animate-none" }

/** 접수 대기, 결과, 문제 확인이 같은 자리와 모양을 쓴다. 동작 버튼은 늘 창 아래에 둔다. */
export function ShipmentNotice({ tone, title, message, children }: {
  tone: keyof typeof icons; title: string; message: string; children?: ReactNode
}) {
  const Icon = icons[tone]
  return <div className="flex gap-3" role={tone === "warning" ? "alert" : "status"}>
    <Icon aria-hidden className={cn("mt-1 size-5 shrink-0", iconTone[tone])} />
    <div className="min-w-0 flex-1">
      <h3 className="text-title font-semibold">{title}</h3>
      <p className="mt-1 text-muted-foreground">{message}</p>
      {children && <div className="mt-4 space-y-4 empty:hidden">{children}</div>}
    </div>
  </div>
}

/** 이름과 내용을 두 열로 맞춘 목록. */
export function ShipmentItems({ title, items }: { title?: string; items: ShipmentIssue["items"] }) {
  return <section>
    {title && <h4 className="mb-1 font-medium">{title}</h4>}
    <ul className="max-h-64 divide-y divide-table-line overflow-auto border-y border-table-line text-table">
      {items.map((item, i) => <li key={i} className="flex gap-4 py-2 tabular-nums">
        <span className="w-44 shrink-0 break-words font-medium">{item.name}</span>
        <span className="min-w-0 flex-1 break-words text-muted-foreground">{item.details.map((detail, j) => <span key={j} className="block">{detail}</span>)}</span>
      </li>)}
    </ul>
  </section>
}
