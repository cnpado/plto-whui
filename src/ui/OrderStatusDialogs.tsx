/*
 * 주문 상태를 바꾸는 작업 창: 보류(주문보류·출고보류)와 출고지시.
 * ERP 창 대신 뜬다(bridge/modal-takeover). 처리 중에는 닫거나 다시 누를 수 없고, 실패하면 적은 내용을 두고 이유를 보인다.
 */
import { useState, type ReactNode } from "react"
import { Loader2 } from "@/components/icons"

import type { InstructChoice, InstructRequest } from "@/bridge/modal-takeover"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/input"
import { RadioGroup, RadioItem } from "@/components/ui/radio-item"
import { confirmFocus } from "./confirm-focus"
import { DialogFrame } from "./DialogFrame"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { DialogTitle } from "./DialogTitle"
import { DialogFooter } from "./DialogFooter"

/** 실행 함수는 실패하면 보일 글을 담은 notice를 던진다. notice가 null이면 창을 닫는다. */
function useSubmit(run: () => Promise<void>, close: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await run()
    } catch (e) {
      const notice = (e as { notice?: string | null }).notice
      if (notice === null) return close()
      setError(notice ?? "처리 결과를 확인하지 못했습니다. 목록에서 상태를 확인하세요.")
      setBusy(false)
    }
  }
  return { busy, error, submit }
}

function StatusDialog({ title, action, busy, error, submit, close, footer, focusAction, children }: {
  title: string
  action: string
  busy: boolean
  error: string | null
  submit: () => void
  close: () => void
  footer?: ReactNode
  focusAction?: boolean
  children: ReactNode
}) {
  return (
    <DialogFrame label={title} onClose={busy ? undefined : close} className="w-[480px]">
      <form
        aria-busy={busy}
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <DialogTitle title={title} onClose={close} disabled={busy} />
        <div className="flex flex-col gap-4 px-5 pb-5">
          {children}
        </div>
        <DialogFooter notice={error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}>
          {footer && <div className="mr-auto">{footer}</div>}
          <Button variant="outline" disabled={busy} onClick={close}>취소</Button>
          <Button type="submit" disabled={busy} {...(focusAction ? confirmFocus : {})}>
            {busy && <Loader2 aria-hidden className="motion-safe:animate-spin" />}
            {action}
          </Button>
        </DialogFooter>
      </form>
    </DialogFrame>
  )
}

const count = (n: number) => n.toLocaleString("ko-KR")

export function HoldDialog({ status, total, run, close }: {
  status: string
  total: number
  run: (reason: string) => Promise<void>
  close: () => void
}) {
  const [reason, setReason] = useState("")
  const state = useSubmit(() => run(reason), close)
  return (
    <StatusDialog title={status} action={status} {...state} close={close}>
      <p className="text-body">선택한 주문 <b className="font-semibold tabular-nums">{count(total)}건</b>을 {status} 상태로 바꿉니다.</p>
      <label className="flex flex-col gap-1">
        <span className="text-label text-muted-foreground">보류 사유</span>
        <Textarea autoFocus rows={4} value={reason} disabled={state.busy} onChange={(e) => setReason(e.target.value)} />
        <span className="text-label text-muted-foreground">적은 사유는 주문 메모로 저장됩니다.</span>
      </label>
      <p className="text-label text-muted-foreground">묶음 주문을 나눠 보내려면 묶음을 먼저 분리하세요.</p>
    </StatusDialog>
  )
}

export function InstructDialog({ request, run, close }: {
  request: Pick<InstructRequest, "count" | "all" | "canBundle" | "stock" | "saved">
  run: (choice: InstructChoice) => Promise<void>
  close: () => void
}) {
  const [choice, setChoice] = useState(request.saved)
  const state = useSubmit(() => run(choice), close)
  const pick = (bundle: boolean) => { if (!state.busy) setChoice((c) => ({ ...c, bundle })) }
  return (
    <StatusDialog
      title="출고지시"
      action="출고지시"
      focusAction
      {...state}
      close={close}
      footer={request.canBundle && (
        <label className="inline-flex items-center gap-2 text-table">
          <Checkbox checked={choice.remember} disabled={state.busy} onCheckedChange={(v) => setChoice((c) => ({ ...c, remember: v === true }))} />
          선택 기억
        </label>
      )}
    >
      <div className="flex flex-col gap-1">
        <p className="text-body">
          {request.all ? "출고할 수 있는 전체 주문" : "선택한 주문"} <b className="font-semibold tabular-nums">{count(request.count)}건</b>을 출고대기로 바꿉니다.
        </p>
        {request.all && <p className="text-muted-foreground">일부만 처리하려면 취소한 뒤 주문을 선택하세요.</p>}
      </div>
      {request.canBundle && (
        <div className="flex flex-col gap-2">
          <p id="instruct-bundle">출고관리에 묶음 기준이 같은 출고대기·출고보류 주문이 있으면</p>
          <RadioGroup aria-labelledby="instruct-bundle">
            <RadioItem checked={!choice.bundle} onSelect={() => pick(false)}>묶지 않습니다</RadioItem>
            <RadioItem checked={choice.bundle} onSelect={() => pick(true)}>한 묶음으로 합칩니다</RadioItem>
          </RadioGroup>
          {choice.bundle && <Alert variant="warning"><AlertDescription>출고지시하는 주문의 묶음번호가 바뀝니다.</AlertDescription></Alert>}
        </div>
      )}
      {request.stock && <p className="text-label text-muted-foreground">SKU상품을 매칭하지 않은 주문은 재고가 관리되지 않습니다. 출고 후에도 매칭할 수 있습니다.</p>}
    </StatusDialog>
  )
}
